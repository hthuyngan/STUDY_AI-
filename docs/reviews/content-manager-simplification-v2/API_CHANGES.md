# API Changes

# API Changes

- Chapter create now resolves an omitted edition to the canonical Math 12 GDPT 2018 edition by stable grade, subject and framework codes; an explicit out-of-scope edition is rejected.
- Lesson and topic create validate that their chapter belongs to the same canonical scope.
- Question create, update and import enforce Math 12 scope, validate chapter/lesson relationships, and resolve omitted scope to `12` / `sub_math12`.
- Existing routes remain available for compatibility. Legacy curriculum and lesson URLs map to the unified learning-materials view in the Content Manager shell.
