import { readFile } from 'node:fs/promises';

import { getDMMF } from '@prisma/get-dmmf';

import type {
  ErdColumn,
  ErdEdge,
  ErdGraph,
  ErdNode,
  RelationCardinality,
} from '../shared/erd-types.js';

export async function parsePrismaSchema(schemaPath: string): Promise<ErdGraph> {
  const datamodel = await readFile(schemaPath, 'utf-8');
  const dmmf = await getDMMF({ datamodel });

  if (!('datamodel' in dmmf)) {
    const details =
      'message' in dmmf && typeof dmmf.message === 'string' ? dmmf.message : JSON.stringify(dmmf);
    throw new Error(`Error al parsear schema.prisma: ${details}`);
  }

  const nodes: ErdNode[] = [];
  const edges: ErdEdge[] = [];
  const seenImplicitM2M = new Set<string>();

  // Mapa rápido para consultar el lado inverso de cada relación
  const modelsByName = new Map(dmmf.datamodel.models.map((model) => [model.name, model]));

  for (const model of dmmf.datamodel.models) {
    // 1. Identificar campos escalares que actúan como llaves foráneas
    const fkFields = new Set<string>();
    for (const field of model.fields) {
      if (field.kind === 'object' && field.relationFromFields?.length) {
        for (const fk of field.relationFromFields) {
          fkFields.add(fk);
        }
      }
    }

    // 2. Extraer columnas escalares y enums
    const columns: ErdColumn[] = model.fields
      .filter((f) => f.kind === 'scalar' || f.kind === 'enum')
      .map((f) => ({
        name: f.name,
        type: String(f.type),
        isId: Boolean(f.isId),
        isUnique: Boolean(f.isUnique),
        isRequired: Boolean(f.isRequired),
        isList: Boolean(f.isList),
        isFk: fkFields.has(f.name),
        kind: f.kind === 'enum' ? 'enum' : 'scalar',
      }));

    nodes.push({
      id: model.name,
      name: model.name,
      dbName: model.dbName ?? null,
      columns,
    });

    // 3. Extraer relaciones
    for (const field of model.fields) {
      if (field.kind !== 'object') continue;

      const targetModelName = String(field.type);
      const relationName = field.relationName ?? `${model.name}_${field.name}`;
      const fromFields = field.relationFromFields ? [...field.relationFromFields] : [];
      const toFields = field.relationToFields ? [...field.relationToFields] : [];

      // Caso A: Relación con FK explícita en este modelo (1:1 o 1:N)
      if (fromFields.length > 0) {
        const targetModel = modelsByName.get(targetModelName);
        const inverseField = targetModel?.fields.find(
          (f) => f.kind === 'object' && f.relationName === field.relationName && f !== field,
        );

        const isOneToOne =
          inverseField !== undefined
            ? !inverseField.isList
            : fromFields.every((fk) => {
                const col = model.fields.find((c) => c.name === fk);
                return Boolean(col?.isUnique || col?.isId);
              });

        const cardinality: RelationCardinality = isOneToOne ? '1:1' : '1:N';

        edges.push({
          id: `${model.name}.${field.name}->${targetModelName}`,
          from: model.name,
          to: targetModelName,
          fromFields,
          toFields,
          relationName,
          cardinality,
          isSelfRelation: model.name === targetModelName,
          isImplicitManyToMany: false,
        });
        continue;
      }

      // Caso B: Relación implícita N:M (ambos lados son listas sin relationFromFields)
      if (field.isList && fromFields.length === 0) {
        const targetModel = modelsByName.get(targetModelName);
        const inverseField = targetModel?.fields.find(
          (f) =>
            f.kind === 'object' &&
            f.isList &&
            f.relationName === field.relationName &&
            (!f.relationFromFields || f.relationFromFields.length === 0),
        );

        if (inverseField && !seenImplicitM2M.has(relationName)) {
          seenImplicitM2M.add(relationName);
          edges.push({
            id: `m2m:${relationName}`,
            from: model.name,
            to: targetModelName,
            fromFields: [],
            toFields: [],
            relationName,
            cardinality: 'N:M',
            isSelfRelation: model.name === targetModelName,
            isImplicitManyToMany: true,
          });
        }
      }
    }
  }

  return {
    nodes,
    edges,
    schemaPath,
    parsedAt: new Date().toISOString(),
  };
}
