Compatibility adapter for interactive-shader-format 2.8.1. The renderer only uses
the default export's eval method for pass dimensions. Delegate it to the maintained
mathjs/number evaluate API rather than the deprecated parser and mathjs 3.

The root npm override installs this package; do not remove it or run audit fix to
upgrade ISF without checking its dependency tree. ISF is pinned because other
releases include obsolete Babel/ESLint runtime dependencies.

Reference: https://mathjs.org/docs/custom_bundling.html#numbers-only
