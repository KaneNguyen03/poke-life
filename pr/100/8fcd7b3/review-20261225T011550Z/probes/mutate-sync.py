import sys

p = '<scratch>/clone/apps/web/src/features/bowl-builder/BowlBuilderPage.tsx'
s = open(p).read()
old_imp = "import { useReducer } from 'react';"
old_nav = "  const navigate = useNavigate();\n"
assert old_imp in s and old_nav in s
s = s.replace(old_imp, "import { useLayoutEffect, useReducer, useState } from 'react';")
s = s.replace(old_nav, old_nav + "  const [, setMeasured] = useState(false);\n  useLayoutEffect(() => {\n    setMeasured(true);\n  }, []);\n")
open(p, 'w').write(s)
print('applied: a setState in a useLayoutEffect on the builder page')
