CREATE TABLE "finance_account" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "finance_category" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"icon" text DEFAULT 'tag' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "finance_pocket" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"account_id" uuid NOT NULL,
	"name" text NOT NULL,
	"icon" text DEFAULT 'wallet' NOT NULL,
	"tone" text DEFAULT 'blue' NOT NULL,
	"is_main" boolean DEFAULT false NOT NULL,
	"target_amount" bigint,
	"target_date" date,
	"sort" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "finance_txn" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"pocket_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"amount" bigint NOT NULL,
	"date" date NOT NULL,
	"category_id" uuid,
	"note" text,
	"transfer_id" uuid,
	"batch_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "finance_txn_amount_nonzero" CHECK ("finance_txn"."amount" <> 0),
	CONSTRAINT "finance_txn_income_positive" CHECK ("finance_txn"."kind" <> 'income' or "finance_txn"."amount" > 0),
	CONSTRAINT "finance_txn_expense_negative" CHECK ("finance_txn"."kind" <> 'expense' or "finance_txn"."amount" < 0),
	CONSTRAINT "finance_txn_transfer_paired" CHECK ("finance_txn"."kind" <> 'transfer' or "finance_txn"."transfer_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "finance_account" ADD CONSTRAINT "finance_account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_category" ADD CONSTRAINT "finance_category_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_pocket" ADD CONSTRAINT "finance_pocket_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_pocket" ADD CONSTRAINT "finance_pocket_account_id_finance_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."finance_account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_txn" ADD CONSTRAINT "finance_txn_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_txn" ADD CONSTRAINT "finance_txn_pocket_id_finance_pocket_id_fk" FOREIGN KEY ("pocket_id") REFERENCES "public"."finance_pocket"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_txn" ADD CONSTRAINT "finance_txn_category_id_finance_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."finance_category"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "finance_pocket_one_main_idx" ON "finance_pocket" USING btree ("account_id") WHERE "finance_pocket"."is_main";--> statement-breakpoint
CREATE INDEX "finance_pocket_user_idx" ON "finance_pocket" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "finance_txn_user_pocket_date_idx" ON "finance_txn" USING btree ("user_id","pocket_id","date");--> statement-breakpoint
CREATE INDEX "finance_txn_user_date_idx" ON "finance_txn" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "finance_txn_transfer_idx" ON "finance_txn" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "finance_txn_batch_idx" ON "finance_txn" USING btree ("batch_id");