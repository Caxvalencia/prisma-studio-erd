export interface ErdColumn {
  name: string;
  type: string;
  isId: boolean;
  isUnique: boolean;
  isRequired: boolean;
  isList: boolean;
  isFk: boolean;
  kind: 'scalar' | 'enum';
}

export interface ErdNode {
  id: string;
  name: string;
  dbName?: string | null;
  columns: ErdColumn[];
}

export type RelationCardinality = '1:1' | '1:N' | 'N:M';

export interface ErdEdge {
  id: string;
  from: string; // Modelo que posee la FK (o primer modelo en N:M implícita)
  to: string; // Modelo referenciado
  fromFields: string[];
  toFields: string[];
  relationName: string;
  cardinality: RelationCardinality;
  isSelfRelation: boolean;
  isImplicitManyToMany: boolean;
}

export interface ErdGraph {
  nodes: ErdNode[];
  edges: ErdEdge[];
  schemaPath: string;
  parsedAt: string;
}

export interface NodePosition {
  x: number;
  y: number;
}

export interface DiagramViewport {
  x: number;
  y: number;
  zoom: number;
}

export type AnnotationKind = 'group' | 'note';

export interface DiagramAnnotation {
  id: string;
  kind: AnnotationKind;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
}

export interface SavedDiagram {
  id: string;
  name: string;
  tables: string[];
  direction: 'LR' | 'TB';
  keysOnly: boolean;
  positions?: Record<string, NodePosition>;
  viewport?: DiagramViewport;
  annotations?: DiagramAnnotation[];
  updatedAt: string;
}
