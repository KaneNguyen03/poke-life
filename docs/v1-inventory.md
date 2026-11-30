# poke-life v1 inventory

What v1 does, and where it is wrong. Taken on 2026-11-29 from `main` at `fcd7c0a`, which is tagged `v1-2024`, and from `KaneNguyen03/poke-life-fe` at `746eace`. Every claim below comes from reading the code or running it on this machine. Nothing ran against a database. A claim marked *(read)* was found by reading the code and was not executed.

## 1. Shape

| | Backend (`poke-life`) | Frontend (`poke-life-fe`) |
|---|---|---|
| Stack | NestJS 10, Prisma 5 (Postgres), Mongoose 8 (MongoDB, chat only), Socket.IO 4, Passport (JWT, Google), express-session | React 18, Vite 7, Tailwind 3, antd 5, Redux Toolkit, axios, socket.io-client, i18next |
| Size | 120 files, 5,092 TS lines in `src/` | 105 files, 8,124 TS/TSX lines in `src/` |
| Commits | 67: Kane Nguyen 28, xuankha1011 19, minhquan291020032003 19, Lại Nguyễn Minh Quân 1 | 54: xuankha1011 31, Kane Nguyen 23 |
| Last change | 2024-10-23 | 2025-08-12 (a UI rework) |
| Deployed | Render, `https://poke-life.onrender.com/api` | Vercel project linked to the repo |

The public API did not respond on 2026-11-29: one `GET /api` timed out after 15 s. It was not retried or revived.

## 2. API endpoints

All paths have the global prefix `/api` (`src/main.ts:12`). A global `AtGuard` (`src/app.module.ts:63-64`) requires a valid access token unless a handler is marked `@Public()`. `RolesGuard` compares positions in the enum `[Customer, Admin]` (`src/common/guards/roles.guard.ts:32-42`), so `@Roles(Customer)` admits every signed-in user, Admin included. In the table, **anon** means no token, **any** means any signed-in user, and **admin** means Admin only. Swagger UI is served at `/api` (`src/main.ts:63`).

| Method | Path | Who | What it does |
|---|---|---|---|
| GET | /auth/google/login | anon | Starts Google OAuth |
| GET | /auth/google-redirect | anon | OAuth callback. Redirects to `http://localhost:5173/login/?access_token=…&refresh_token=…` |
| POST | /auth/local/signup | anon | Creates a User, then a Customer, and returns tokens |
| POST | /auth/local/signin | anon | Returns an access token (15 min) and a refresh token (7 d) |
| POST | /auth/logout | any | Clears the stored refresh hash (broken, see S2) |
| POST | /auth/refresh | anon | Takes `{userId, refreshToken}` in the body and rotates both tokens |
| GET | /auth/local/getCurrentUser | any | Returns the current user without the password or refresh hash |
| GET | /chat | anon | Messages whose `userId === 'admin'` |
| GET | /chat/:userId | anon | Full chat history of any user |
| GET | /chat/sender/:senderId | anon | Messages from any sender |
| POST | /chat/message | anon | Stores a message with a sender chosen by the client |
| POST | /food | admin | Creates a menu item |
| POST | /food/customDish | any | Creates a custom bowl as a new `Food` row and links its ingredients |
| GET | /food | anon | Paged list of all food, custom bowls included |
| GET | /food/customer | any | Paged list without custom bowls |
| GET | /food/customFoodOfCustomer | any | Custom bowls the caller has ordered (broken, see C5) |
| GET/PATCH/DELETE | /food/:id | any / admin / admin | Read, update with a raw Prisma input, soft delete |
| POST | /combo | admin | Creates a combo from food items |
| GET | /combo, /combo/:id | any | List and read. The list includes deleted combos |
| PATCH/DELETE | /combo/:id | admin | Update, soft delete |
| POST/PATCH/DELETE | /combo-item(/:id) | admin | CRUD with raw Prisma inputs |
| GET | /combo-item(/:id) | any | List and read |
| POST/GET/PATCH/DELETE | /customer(/:id) | any | Full CRUD on every customer with raw Prisma inputs (S3) |
| POST | /review | any | Creates a review with a raw Prisma input, so the client picks the customer |
| GET | /review(/:id) | any | List and read |
| PATCH | /review/:id | any | Edits any review |
| DELETE | /review/:id | admin | Soft delete |
| POST | /transaction | any | Meant to create a payment record. Unreachable: its DTO rejects every amount (S4) |
| GET | /transaction/statistics | admin | Dashboard numbers |
| GET | /transaction, /transaction/:id | any | Every customer's payments |
| PATCH/DELETE | /transaction/:id | admin | Update, soft delete |
| POST | /custom-dish-ingredient | any | Links any ingredient to any food, menu items included |
| GET | /custom-dish-ingredient(/:id) | any | List and read |
| PATCH/DELETE | /custom-dish-ingredient/:id | admin | Update, delete |
| POST | /ingredient | admin | Creates an ingredient |
| GET | /ingredient | anon | Lists ingredients |
| GET | /ingredient/:foodID | anon | Ingredients of one food |
| GET | /ingredient/:id | any | Unreachable: shadowed by `/:foodID` (C7) |
| PATCH/DELETE | /ingredient/:id | admin | Update, soft delete |
| POST | /order-detail | any | Adds a line to any order at any price (raw Prisma input) |
| GET | /order-detail, /order-detail/order/:id, /order-detail/:id | any | Every customer's order lines |
| PATCH/DELETE | /order-detail/:id | admin | Update, delete |
| POST | /order | any | Places an order for the caller (see D1, D2) |
| GET | /order | admin | Paged list of all orders |
| GET | /order/customerID | any | The caller's orders |
| GET | /order/detail/:id, /order/:id | any | Any order, by id |
| PATCH | /order/:id | any | Changes any order's status, address or payment method |
| DELETE | /order/:id | any | Soft-deletes any order |

That is 69 handlers: 12 anonymous, 36 open to any signed-in user, 21 admin-only. `node docs/tools/v1-routes.mjs <v1 checkout>` recounts them from the decorators. A WebSocket gateway on the default namespace takes `message` events and broadcasts them to every connected client (`src/chat/chat.gateway.ts:31-40`).

## 3. Data model

Prisma on Postgres (`prisma/schema.prisma`) has 11 models. Keys are UUID strings and names are PascalCase. Every table has an `IsDeleted` flag.

- `Users` holds credentials, role (`Customer|Admin`) and `HashedRt`. `Customers` duplicates the profile. The two are joined only because the signup code reuses the id (`src/auth/auth.service.ts:47`): there is no foreign key, and `Email` is unique on both tables.
- `Food` covers menu items and every custom bowl a customer has made. `Ingredients` and `CustomDishIngredients` (food ↔ ingredient, with quantity) hold the recipes.
- `Combos` and `ComboItems` (combo ↔ food).
- `Orders` holds the contact snapshot and `TotalPrice`. `OrderDetails` holds food, quantity and unit price. `Transactions` holds payment method (`COD|QRCODE`), amount and status (`Pending|Finished|Cancelled`).
- `Reviews` (customer, food, rating, comment).
- Money is `Decimal(10,2)`, but the frontend shows VND (`check-out.tsx:139`), a currency with no minor unit.
- `OrderStatus` is `Pending|Cooking|Finished|Cancelled`, and no transition rules exist.
- Chat lives in MongoDB as one collection `{sender, text, userId, createdAt}` (`src/chat/chat-message-schema.ts`).

Five migrations exist, all from 2024-09-08 and 2024-09-09.

## 4. Frontend pages and flows

The routes are in `src/router/index.ts`:

| Route | Who | Content |
|---|---|---|
| `/` | everyone | One long page: hero, menu, about, custom-dish builder, "workouts" and reviews sections |
| `/login`, `/signup` | everyone | Email and password forms. Google login is commented out (`src/context/google-oauth-provider.tsx:2`) |
| `/check-out` | everyone | Cart, contact form, a choice of 4 payment options (`cod`, `bank_transfer` with a QR, `credit_card`, `e_wallet`; `check-out.tsx:41-70`), place order |
| `/order-success` | everyone | Confirmation built from router state |
| `/profile`, `/order-history/:id` | Customer | Profile, order list and order detail |
| `/admin` | Admin | Dashboard charts, orders table with a status editor, food list (read-only; delete is commented out), a 31-line user stub, admin chat panel |

Flows as built:

- **Custom bowl.** The builder sums calories × quantity on the client (`custom-dishes.tsx:115-118`) and adds a cart item named "Custom Dish" with a random client UUID (`custom-dishes.tsx:79-91`). Checkout then drops it: `cartItems.filter(x => x.Name !== "Custom Dish")` (`check-out.tsx:171`). A custom bowl is never sent to the API, so the project's core feature does not reach an order. *(read)*
- **Checkout.** The client sends `totalAmount` and `paymentMethod: selectedPayment.toUpperCase()` (`check-out.tsx:183-185`). The API's global pipe uses `forbidNonWhitelisted` (`src/main.ts:68`), and `CreateOrderDto` has no `totalAmount`. The method enum is `COD|QRCODE`, while the frontend sends `COD`, `BANK_TRANSFER`, `CREDIT_CARD` or `E_WALLET`. Every order from the current frontend is therefore rejected with 400. `createOrder` catches the error and returns `undefined` (`src/services/order.ts:33-42`), so the customer sees no message. *(read)*
- **Cart.** Redux, persisted to `localStorage` as `guestCart`.
- **Tokens.** Both tokens live in `localStorage` (`src/libs/axios/index.ts:14,42`). Refresh happens on any 401 and sends `sub` decoded from the expired token.
- **Reviews** are static constants (`src/components/ui/review.tsx:1`). The review API is unused.
- **Chat** exists only on the admin side (`src/components/chat/chat.tsx`). There is no customer chat UI. With no messages, the admin panel shows mock customers "John Doe" and "Jane Doe" (`chat.tsx:52-61`).
- **i18n.** en and vi, 300 lines each.

## 5. Defects

Where each defect stands in v2, and the test that proves it gone: the [v1 defect register](quality/v1-defects.md).

Ranked within each group, most serious first.

### Security

- **S1. Anyone can read and write any chat.** All four chat routes are `@Public()` (`src/chat/chat.controller.ts:12-34`). The gateway has `cors: true`, no handshake auth, trusts the client's `sender`/`userId`, and broadcasts every message to every socket (`src/chat/chat.gateway.ts:13,32-39`).
- **S2. Logout signs out every user.** `AtStrategy.validate` returns `{userId, role}` (`src/auth/strategies/at.strategy.ts:17`), but `GetCurrentUserId` reads `user.sub` (`src/common/decorators/get-current-user-id.decorator.ts:8`), which is `undefined`. `logout` then runs `updateMany({ where: { UserID: undefined, HashedRt: { not: null } } })` (`src/auth/auth.service.ts:84-94`), and Prisma drops `undefined` filters, so the call clears every user's refresh token. *(read)*
- **S3. Broken object-level authorization: 17 endpoints let any signed-in user read or change other users' data.** Customer CRUD ×5 (`src/customer/customer.controller.ts:29-83`, which has no `@Roles` at all). `GET/PATCH/DELETE /order/:id` and `GET /order/detail/:id` (`src/order/order.controller.ts:150-205`, with no ownership check in `order.service.ts:328-537`). `GET /transaction` and `GET /transaction/:id` (`src/transaction/transaction.controller.ts:62-97`). Order-detail `POST` and three `GET`s (`src/order-detail/order-detail.controller.ts:34-128`). `POST` and `PATCH /review` (`src/review/review.controller.ts:32-83`). The four anonymous chat routes in S1 come on top of these. The list, with one reason per endpoint, is in `docs/tools/v1-routes.mjs`, which asserts that each one is open to any signed-in user. Run it with `git worktree add /tmp/v1 v1-2024 && node docs/tools/v1-routes.mjs /tmp/v1`. Payment forgery goes through one of these: any customer can `PATCH /order/:id` with `orderStatus: Finished` (`order.controller.ts:175-177`), and that also marks the payment `Finished` (`order.service.ts:425-426,441-453`). Not counted: `POST /custom-dish-ingredient` (`custom-dish-ingredient.controller.ts:36`), which lets any customer change a menu item's recipe. It is a catalog-integrity hole, not access to another user's data.
- **S4. Mass assignment through raw Prisma input types.** `@Body()` is typed as `Prisma.*CreateInput`/`UpdateInput` in 6 controllers, for example `src/customer/customer.controller.ts:37,68`, `src/order-detail/order-detail.controller.ts:44` and `src/review/review.controller.ts:42,79`. These are interfaces, so the emitted parameter type is `Object` (`dist/order-detail/order-detail.controller.js:71`), and `ValidationPipe` skips validation for it. Running v1's pipe with its installed packages passes `{Quantity, Price, Order: {connect: …}, extra}` through unchanged. Nested relation writes such as `Orders: { deleteMany: {} }` therefore reach Prisma. *Correction to the first draft:* `POST /transaction` is **not** a forgery path. Its DTO puts both `@IsDecimal()` (needs a string) and `@Min(1)` (needs a number) on `amount` (`src/transaction/dto/create-transaction.dto.ts:22-23`). Running the pipe, `100`, `"100.00"`, `100.5`, `"1.00"` and `1` were all rejected with 400, so the route cannot create anything.
- **S5. Default session secret.** `secret: process.env.SESSION_SECRET || 'my-secret'` (`src/main.ts:39`). Sessions exist only to serve Passport/Google, and the serializer is commented out (`src/auth/auth.module.ts:9`). No setting is checked at boot: `AT_SECRET`, `RT_SECRET` and `MONGODB_URI` (`src/app.module.ts:40`, which falls back to `''`) can all be missing.
- **S6. Tokens in URLs and in localStorage.** The OAuth redirect puts both tokens in a query string to a hardcoded `localhost` origin (`src/auth/auth.controller.ts:38`), and the frontend stores both tokens in `localStorage`. The Google callback URL omits the `/api` prefix (`src/auth/strategies/google.strategy.ts:14`), so the Google flow cannot have worked. Google sign-in also forces `role: Customer` on existing admins (`google.strategy.ts:29`, `auth.service.ts:179`) and creates no `Customers` row (`auth.service.ts:165-173`), and those users cannot place orders afterwards.
- **S7. Weak input rules at signup.** Email is only `@IsString()` and the password has no length rule (`src/auth/dto/auth.dto.ts:6-13`). Review `Rating` is unbounded. Sign-in failures return 403 rather than 401 (`auth.service.ts:72-75`).
- **S8. 28 known-vulnerable production dependencies** (`npm audit --omit=dev`: 2 critical, 16 high, 7 moderate, 3 low).

### Data integrity

- **D1. Order placement is not atomic.** `OrderService.create` (`src/order/order.service.ts:19-192`) makes up to 3 + 2n separate writes (order, each line, each combo line, transaction) with no `$transaction`, and lines are looked up after the order already exists. Any failure leaves an order with no lines or no payment.
- **D2. Every combo order fails after the order row is written.** Combo lines read `item.foodID` and `item.quantity` (`order.service.ts:128,135,141`), but the Prisma fields are `FoodID` and `Quantity`. `findUnique({ where: { FoodID: undefined } })` throws, which leaves an orphan order from D1. *(read)*
- **D3. Signup makes two separate writes.** User, then Customer (`src/auth/auth.service.ts:25-53`). If the second write fails, for example because `Customers.Email` is unique and a stale row exists, the result is a user who can sign in but cannot order.
- **D4. Soft delete of an order does not delete its lines.** `findUnique` is not awaited (`order.service.ts:474`), so the not-found check is always truthy. The line updates are built and never awaited (`order.service.ts:490`). Prisma queries are lazy, so they never execute.
- **D5. No order or payment state machine.** Any open status can be set to any status, and `Finished` can be skipped to or reached from `Pending` (`order.service.ts:405-417`). An update without a status resets the transaction to `Pending` (`order.service.ts:444`).
- **D6. Money as `Decimal(10,2)` for VND**, with prices copied from `Food` at order time but no snapshot of names or calories. Custom bowls are stored as `Food` rows with no owner (`src/food/food.service.ts:58-68`), so the menu table fills with one-off rows.
- **D7. Two Prisma clients, two pools.** `PrismaService` (`src/prisma/prisma.service.ts`) and `DatabaseService` (`src/database/database.service.ts`) each open their own connection pool against the same database.

### Correctness

- **C1. Custom bowl calories ignore quantity.** `totalCalories += ingre.Calories` (`src/food/food.service.ts:53`), while price multiplies by quantity on line 55. The same bug is in combos (`src/combo/combo.service.ts:31`). The calorie total, the product's headline feature, is wrong for any portion above 1.
- **C2. The frontend cannot place an order.** Custom bowls are filtered out, and the request carries a forbidden property and an unknown payment method (section 4).
- **C3. Errors are swallowed and returned as 200 with an empty body.** `catch (error) { console.log(...) }` with no rethrow appears in `order.service.ts:322,371,389,466,534`, `transaction.service.ts:57,322,343,392`, `food.service.ts:29,93,122` and `combo.service.ts:70`. A "not found" becomes an empty 200.
- **C4. "No rows" is treated as an error.** Empty lists throw 404 (`order.service.ts:248`, `food.service.ts:120`).
- **C5. Inverted result.** `return result.length == 0 ? result : 'Your custom dish has not found'` (`src/food/food.service.ts:251`).
- **C6. Pagination filters after paging.** `findAllForCustomer` pages first and then removes custom bowls with an N+1 query (`food.service.ts:149-177`), so pages come back short.
- **C7. Route shadowing.** `GET /ingredient/:foodID` (`src/ingredient/ingredient.controller.ts:62`) captures `GET /ingredient/:id` (line 72).
- **C8. Statistics mix years and group by timestamp.** Monthly charts group every year into the same 12 months (`src/transaction/transaction.service.ts:106-123,209-225`). `groupBy CreatedAt` returns one group per row.
- **C9. Deleted rows leak.** `combo.findAll`, `food.findOne` and `review.findAll` ignore `IsDeleted` (`combo.service.ts:75-77`, `food.service.ts:258-262`).

### Maintainability

- **M1. 21 spec files only assert `should be defined`, and 20 of them cannot load.** Jest has no `moduleNameMapper` for the `src/...` imports (`package.json` `jest` block), so 20 of 21 suites fail with `Cannot find module 'src/database/database.service'`. The e2e spec tests a `Hello World` route that does not exist and does not typecheck (`test/app.e2e-spec.ts:19`). The brief counted 22 files: that is 21 under `src/` plus the e2e spec.
- **M2. `src/order/order.service.ts` is 538 lines** of nested `if/else` with Vietnamese and English comments, raw `Error` throws (turned into 500s), and `console.log` for logging.
- **M3. No-op guards.** `@UseGuards(AtStrategy)` is applied to 10 controllers (for example `src/food/food.controller.ts:32`). A Passport strategy has no `canActivate`, so Nest drops it, and readers believe a guard is there.
- **M4. Dead and contradictory configuration.** `JwtModule` is configured with `JWT_SECRET` (`src/auth/auth.module.ts:42`), but tokens are signed with `AT_SECRET` and `RT_SECRET`. `RtGuard` and `RtStrategy` are unused. The CORS allowlist is hardcoded (`src/main.ts:17-22`).
- **M5. `npm run lint` runs `eslint --fix`**, so the check rewrites files. There is no CI of any kind (no `.github/`).
- **M6. A second database only for chat.** MongoDB serves one collection and adds a second data store, a second set of credentials and a boot dependency.
- **M7. Frontend config spreads one URL across 15 env vars** (`VITE_SIGNIN_API`, `VITE_FOOD_API`, …), and the base URL is named `VITE_API_SECRET`. The frontend ships one 1.22 MB JS chunk, and `npx eslint .` crashes on a rule-loading error.

## 6. Committed secrets

Checked: the working tree and `git log --all -p` of both repos, for env files, connection strings with credentials, JWT, session and OAuth secret names, and common API-key prefixes (`sk-`, `AIza`, `GOCSPX-`). Values were classified by shape and never printed.

**Backend.** No env file has ever been committed, and no connection string with a password appears in history. The only literal "password" is the placeholder `Password: 'google'` for OAuth users (`src/auth/auth.service.ts:170`). It is not a secret, but it is a bad sentinel: `argon2.verify` on it throws, and the throw becomes a 500 at sign-in. **No sensitive values found.**

**Frontend.** `.env` is tracked and has changed in 10 commits (2024-09-18 to 2025-08-12). Variable names across all versions:

| Variable | Value shape | Sensitive? |
|---|---|---|
| `VITE_API_SECRET` | URL of the Render API | No. It is the public API base URL despite its name. |
| `VITE_APP_GOOGLE_CLIENT_ID` | `…apps.googleusercontent.com` | No. An OAuth client ID is public by design. No client *secret* was ever committed. |
| `VITE_SIGNIN_API`, `VITE_SIGNUP_API`, `VITE_LOGOUT_API`, `VITE_REFRESH_API`, `VITE_CURRENT_USER_API`, `VITE_GOOGLE_SIGNIN_API`, `VITE_FOOD_API`, `VITE_ORDERS_API`, `VITE_ORDERS_BY_ID_API`, `VITE_ORDERDETAILS_BY_ID_API`, `VITE_INGREDIENT_API`, `VITE_STATISTICS_API` | Relative API paths | No |

Every `VITE_*` value is compiled into the public bundle, so nothing in that file could be a secret. **No rotation is needed.** v2 should still not track `.env` files and should rename the base-URL variable.

## 7. Measured baseline

Machine: this host (aarch64, 2 cores, Node 26.13.1, npm 11.20.0). Commands were run on a clean checkout of `fcd7c0a`.

| Check | Backend | Frontend |
|---|---|---|
| `npm ci` | pass (5 install scripts flagged by npm's allowScripts) | pass |
| `npm run build` | pass, 6.6 s | pass, one JS chunk of 1,224 kB (373 kB gzip) and 63 kB CSS |
| `npm test` | **20 of 21 suites fail to run, 1 test passes, 0 behaviour tests** | no test script, no tests |
| Lint errors | **3 errors, 0 warnings** (`npx eslint "{src,apps,libs,test}/**/*.ts"`, without `--fix`) | **lint crashes** (`TypeError` loading `@typescript-eslint/no-unused-expressions`) |
| `tsc --noEmit` (whole project) | 1 error (`test/app.e2e-spec.ts`) | 0 (part of `build`) |
| `npm audit --omit=dev` | 28 vulnerabilities: 2 critical, 16 high | 26 vulnerabilities: 0 critical, 19 high |
| Public API | no response within 15 s on 2026-11-29 | n/a |
