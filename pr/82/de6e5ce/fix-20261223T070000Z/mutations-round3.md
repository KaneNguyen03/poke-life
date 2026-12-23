| Wrong change | Test (`-t`) | Without it | With it |
| --- | --- | --- | --- |
| m70 R03 allowance 0 | reading the bytes of the system | exit 0 | exit 1 red |
| m71 R05 rescue does not read the first output | reading the bytes of the system | exit 0 | exit 1 red |
| m72 R14 cost check always true | more than it reserved | exit 0 | exit 1 red |
| m73 R15 priced check always true | price table lacks | exit 0 | exit 1 red |
| m74 inference_geo dropped | CUSTOM_HEADERS | exit 0 | exit 1 red |
| m74 inference_geo dropped | sets the model parameters | exit 0 | exit 1 red |
| m75 geo refusal unexplained | inference_geo | exit 0 | exit 1 red |
