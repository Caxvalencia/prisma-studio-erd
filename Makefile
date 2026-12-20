.DEFAULT_GOAL := help

BUMP ?= patch

.PHONY: help check dry-run check-clean-git check-npm-auth publish publish-patch publish-minor publish-major

help:
	@echo "Uso:"
	@echo "  make check          - Ejecuta typecheck, lint, format:check y build"
	@echo "  make dry-run        - Ejecuta check y previsualiza el paquete con npm pack --dry-run"
	@echo "  make publish        - Sube versión ($(BUMP)), actualiza CHANGELOG, pushea tag y publica en npm (BUMP=patch|minor|major)"
	@echo "  make publish-patch  - Publica incrementando versión patch (0.1.0 -> 0.1.1)"
	@echo "  make publish-minor  - Publica incrementando versión minor (0.1.0 -> 0.2.0)"
	@echo "  make publish-major  - Publica incrementando versión major (0.1.0 -> 1.0.0)"

check:
	pnpm run build

dry-run: check
	npm pack --dry-run

check-clean-git:
	@if [ -n "$$(git status --porcelain)" ]; then \
		echo "Error: hay cambios sin commitear en git. Haz commit antes de publicar."; \
		exit 1; \
	fi

check-npm-auth:
	@npm whoami >/dev/null 2>&1 || { \
		echo "Error: no has iniciado sesión en npm. Ejecuta 'npm login' primero."; \
		exit 1; \
	}

publish: check-clean-git check-npm-auth check
	@case "$(BUMP)" in \
		patch|minor|major) ;; \
		*) echo "Error: BUMP debe ser patch, minor o major (recibido: $(BUMP))"; exit 1 ;; \
	esac
	npm version $(BUMP) --no-git-tag-version
	node scripts/changelog.mjs
	pnpm exec prettier --write CHANGELOG.md package.json
	@VERSION=$$(node -p "require('./package.json').version"); \
	git add package.json CHANGELOG.md && \
	git commit -m "chore(release): v$$VERSION" && \
	git tag -a "v$$VERSION" -m "v$$VERSION"
	git push --follow-tags
	npm publish --access public

publish-patch:
	@$(MAKE) publish BUMP=patch

publish-minor:
	@$(MAKE) publish BUMP=minor

publish-major:
	@$(MAKE) publish BUMP=major
