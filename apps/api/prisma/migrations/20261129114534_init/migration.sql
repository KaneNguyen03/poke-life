-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'ADMIN');

-- CreateEnum
CREATE TYPE "IngredientCategory" AS ENUM ('BASE', 'PROTEIN', 'TOPPING', 'SAUCE', 'CRUNCH');

-- CreateEnum
CREATE TYPE "ProductKind" AS ENUM ('SIGNATURE_BOWL', 'SIDE');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('AWAITING_PAYMENT', 'PLACED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH_ON_DELIVERY', 'SIMULATED_CARD');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED', 'VOIDED');

-- CreateEnum
CREATE TYPE "LineKind" AS ENUM ('PRODUCT', 'CUSTOM_BOWL');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "role" "Role" NOT NULL DEFAULT 'CUSTOMER',
    "locale" TEXT NOT NULL DEFAULT 'vi',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "replaced_at" TIMESTAMP(3),
    "replaced_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredients" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_vi" TEXT NOT NULL,
    "category" "IngredientCategory" NOT NULL,
    "kcal_per_portion" INTEGER NOT NULL,
    "price_vnd" INTEGER NOT NULL,
    "portion_grams" INTEGER NOT NULL,
    "tags" TEXT[],
    "max_portions" INTEGER NOT NULL DEFAULT 3,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ingredients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "kind" "ProductKind" NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_vi" TEXT NOT NULL,
    "desc_en" TEXT NOT NULL,
    "desc_vi" TEXT NOT NULL,
    "price_vnd" INTEGER NOT NULL,
    "kcal" INTEGER,
    "image_url" TEXT,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_ingredients" (
    "product_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "portions" INTEGER NOT NULL,

    CONSTRAINT "product_ingredients_pkey" PRIMARY KEY ("product_id","ingredient_id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "OrderStatus" NOT NULL,
    "subtotal_vnd" INTEGER NOT NULL,
    "delivery_fee_vnd" INTEGER NOT NULL,
    "total_vnd" INTEGER NOT NULL,
    "total_kcal" INTEGER NOT NULL,
    "contact_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "note" TEXT,
    "idempotency_key" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_lines" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "kind" "LineKind" NOT NULL,
    "product_id" UUID,
    "name_en" TEXT NOT NULL,
    "name_vi" TEXT NOT NULL,
    "unit_price_vnd" INTEGER NOT NULL,
    "unit_kcal" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_line_ingredients" (
    "order_line_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "portions" INTEGER NOT NULL,
    "kcal_per_portion" INTEGER NOT NULL,
    "price_vnd" INTEGER NOT NULL,

    CONSTRAINT "order_line_ingredients_pkey" PRIMARY KEY ("order_line_id","ingredient_id")
);

-- CreateTable
CREATE TABLE "order_events" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "from" "OrderStatus",
    "to" "OrderStatus" NOT NULL,
    "actor_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL,
    "amount_vnd" INTEGER NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'simulated',
    "provider_ref" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_replaced_by_id_key" ON "refresh_tokens"("replaced_by_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");

-- CreateIndex
CREATE UNIQUE INDEX "ingredients_slug_key" ON "ingredients"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "orders_number_key" ON "orders"("number");

-- CreateIndex
CREATE INDEX "orders_status_created_at_idx" ON "orders"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "orders_user_id_idempotency_key_key" ON "orders"("user_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "order_lines_order_id_idx" ON "order_lines"("order_id");

-- CreateIndex
CREATE INDEX "order_events_order_id_created_at_idx" ON "order_events"("order_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payments_order_id_key" ON "payments"("order_id");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_replaced_by_id_fkey" FOREIGN KEY ("replaced_by_id") REFERENCES "refresh_tokens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_ingredients" ADD CONSTRAINT "product_ingredients_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_ingredients" ADD CONSTRAINT "product_ingredients_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_line_ingredients" ADD CONSTRAINT "order_line_ingredients_order_line_id_fkey" FOREIGN KEY ("order_line_id") REFERENCES "order_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_line_ingredients" ADD CONSTRAINT "order_line_ingredients_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row rules Prisma cannot express (design §5.3). Hand-written; `prisma migrate diff` ignores CHECKs.
ALTER TABLE "users" ADD CONSTRAINT "users_email_lowercase" CHECK ("email" = lower("email"));

ALTER TABLE "ingredients"
  ADD CONSTRAINT "ingredients_kcal_per_portion_nonneg" CHECK ("kcal_per_portion" >= 0),
  ADD CONSTRAINT "ingredients_price_vnd_nonneg" CHECK ("price_vnd" >= 0),
  ADD CONSTRAINT "ingredients_portion_grams_positive" CHECK ("portion_grams" > 0),
  ADD CONSTRAINT "ingredients_max_portions_range" CHECK ("max_portions" BETWEEN 1 AND 5);

ALTER TABLE "products"
  ADD CONSTRAINT "products_price_vnd_nonneg" CHECK ("price_vnd" >= 0),
  ADD CONSTRAINT "products_kcal_nonneg" CHECK ("kcal" >= 0),
  ADD CONSTRAINT "products_kcal_only_for_sides" CHECK (("kind" = 'SIDE') = ("kcal" IS NOT NULL));

ALTER TABLE "product_ingredients"
  ADD CONSTRAINT "product_ingredients_portions_range" CHECK ("portions" BETWEEN 1 AND 5);

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_subtotal_vnd_nonneg" CHECK ("subtotal_vnd" >= 0),
  ADD CONSTRAINT "orders_delivery_fee_vnd_nonneg" CHECK ("delivery_fee_vnd" >= 0),
  ADD CONSTRAINT "orders_total_kcal_nonneg" CHECK ("total_kcal" >= 0),
  ADD CONSTRAINT "orders_total_is_subtotal_plus_fee" CHECK ("total_vnd" = "subtotal_vnd" + "delivery_fee_vnd");

ALTER TABLE "order_lines"
  ADD CONSTRAINT "order_lines_unit_price_vnd_nonneg" CHECK ("unit_price_vnd" >= 0),
  ADD CONSTRAINT "order_lines_unit_kcal_nonneg" CHECK ("unit_kcal" >= 0),
  ADD CONSTRAINT "order_lines_quantity_range" CHECK ("quantity" BETWEEN 1 AND 20),
  ADD CONSTRAINT "order_lines_product_iff_product_kind" CHECK (("kind" = 'PRODUCT') = ("product_id" IS NOT NULL));

ALTER TABLE "order_line_ingredients"
  ADD CONSTRAINT "order_line_ingredients_portions_range" CHECK ("portions" BETWEEN 1 AND 5),
  ADD CONSTRAINT "order_line_ingredients_kcal_per_portion_nonneg" CHECK ("kcal_per_portion" >= 0),
  ADD CONSTRAINT "order_line_ingredients_price_vnd_nonneg" CHECK ("price_vnd" >= 0);

ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_vnd_nonneg" CHECK ("amount_vnd" >= 0);
