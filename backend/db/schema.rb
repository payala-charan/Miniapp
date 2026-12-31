# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[7.2].define(version: 2026_12_31_100000) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "plpgsql"

  create_table "account_memberships", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "user_id", null: false
    t.string "role", default: "owner", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id", "user_id"], name: "index_account_memberships_on_account_id_and_user_id", unique: true
    t.index ["account_id"], name: "index_account_memberships_on_account_id"
    t.index ["user_id"], name: "index_account_memberships_on_user_id"
  end

  create_table "accounts", force: :cascade do |t|
    t.string "name", null: false
    t.string "account_type", default: "personal", null: false
    t.bigint "owner_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["owner_id"], name: "index_accounts_on_owner_id"
  end

  create_table "active_storage_attachments", force: :cascade do |t|
    t.string "name", null: false
    t.string "record_type", null: false
    t.bigint "record_id", null: false
    t.bigint "blob_id", null: false
    t.datetime "created_at", null: false
    t.index ["blob_id"], name: "index_active_storage_attachments_on_blob_id"
    t.index ["record_type", "record_id", "name", "blob_id"], name: "index_active_storage_attachments_uniqueness", unique: true
  end

  create_table "active_storage_blobs", force: :cascade do |t|
    t.string "key", null: false
    t.string "filename", null: false
    t.string "content_type"
    t.text "metadata"
    t.string "service_name", null: false
    t.bigint "byte_size", null: false
    t.string "checksum"
    t.datetime "created_at", null: false
    t.index ["key"], name: "index_active_storage_blobs_on_key", unique: true
  end

  create_table "active_storage_variant_records", force: :cascade do |t|
    t.bigint "blob_id", null: false
    t.string "variation_digest", null: false
    t.index ["blob_id", "variation_digest"], name: "index_active_storage_variant_records_uniqueness", unique: true
  end

  create_table "balance_thresholds", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.decimal "minimum_balance", precision: 12, scale: 2, default: "0.0", null: false
    t.boolean "is_active", default: true, null: false
    t.datetime "last_alerted_at"
    t.decimal "last_alerted_balance", precision: 12, scale: 2
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_balance_thresholds_on_account_id", unique: true
  end

  create_table "budgets", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.string "category", null: false
    t.decimal "monthly_limit", precision: 12, scale: 2, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id", "category"], name: "index_budgets_on_account_id_and_category", unique: true
  end

  create_table "documents", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "title", null: false
    t.string "category", default: "General", null: false
    t.text "description"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id", "category"], name: "index_documents_on_user_id_and_category"
    t.index ["user_id", "created_at"], name: "index_documents_on_user_id_and_created_at"
    t.index ["user_id"], name: "index_documents_on_user_id"
  end

  create_table "expenses", force: :cascade do |t|
    t.string "name"
    t.decimal "amount", precision: 12, scale: 2, default: "0.0", null: false
    t.string "transaction_type", default: "expense", null: false
    t.string "category", default: "General", null: false
    t.text "description"
    t.date "transaction_date", default: -> { "CURRENT_DATE" }, null: false
    t.bigint "account_id"
    t.bigint "user_id"
    t.datetime "created_at", default: -> { "CURRENT_TIMESTAMP" }, null: false
    t.datetime "updated_at", default: -> { "CURRENT_TIMESTAMP" }, null: false
    t.bigint "recurring_transaction_id"
    t.date "recurring_on"
    t.index ["account_id", "category"], name: "index_expenses_on_account_id_and_category"
    t.index ["account_id", "transaction_date"], name: "index_expenses_on_account_id_and_transaction_date"
    t.index ["account_id", "transaction_type"], name: "index_expenses_on_account_id_and_transaction_type"
    t.index ["account_id"], name: "index_expenses_on_account_id"
    t.index ["recurring_transaction_id", "recurring_on"], name: "index_expenses_on_recurring_transaction_id_and_recurring_on", unique: true
    t.index ["user_id"], name: "index_expenses_on_user_id"
  end

  create_table "habit_completions", force: :cascade do |t|
    t.bigint "habit_id", null: false
    t.bigint "user_id", null: false
    t.date "completed_on", null: false
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["habit_id", "completed_on"], name: "index_habit_completions_on_habit_id_and_completed_on", unique: true
    t.index ["habit_id"], name: "index_habit_completions_on_habit_id"
    t.index ["user_id", "completed_on"], name: "index_habit_completions_on_user_id_and_completed_on"
    t.index ["user_id"], name: "index_habit_completions_on_user_id"
  end

  create_table "habit_push_deliveries", force: :cascade do |t|
    t.bigint "habit_id", null: false
    t.date "delivered_on", null: false
    t.datetime "created_at", default: -> { "CURRENT_TIMESTAMP" }, null: false
    t.index ["habit_id", "delivered_on"], name: "index_habit_push_deliveries_on_habit_id_and_delivered_on", unique: true
  end

  create_table "habits", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "name", null: false
    t.text "description"
    t.integer "weekdays", default: [0, 1, 2, 3, 4, 5, 6], null: false, array: true
    t.string "reminder_time"
    t.string "color", default: "#6366f1", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id", "created_at"], name: "index_habits_on_user_id_and_created_at"
    t.index ["user_id"], name: "index_habits_on_user_id"
  end

  create_table "notes", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "title", null: false
    t.text "content", default: "", null: false
    t.string "category", default: "General", null: false
    t.boolean "pinned", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "color", default: "default", null: false
    t.index ["user_id", "category"], name: "index_notes_on_user_id_and_category"
    t.index ["user_id", "pinned", "updated_at"], name: "index_notes_on_user_id_and_pinned_and_updated_at"
    t.index ["user_id"], name: "index_notes_on_user_id"
  end

  create_table "push_subscriptions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "endpoint", null: false
    t.text "p256dh", null: false
    t.string "auth", null: false
    t.string "user_agent"
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["endpoint"], name: "index_push_subscriptions_on_endpoint", unique: true
    t.index ["user_id"], name: "index_push_subscriptions_on_user_id"
  end

  create_table "recurring_transactions", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "user_id"
    t.string "name", null: false
    t.decimal "amount", precision: 12, scale: 2, null: false
    t.string "transaction_type", default: "expense", null: false
    t.string "category", default: "General", null: false
    t.text "description"
    t.string "frequency", default: "monthly", null: false
    t.date "start_date", null: false
    t.date "end_date"
    t.date "next_run_on", null: false
    t.date "last_run_on"
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id", "active", "next_run_on"], name: "idx_on_account_id_active_next_run_on_998425029a"
    t.index ["account_id"], name: "index_recurring_transactions_on_account_id"
    t.index ["user_id"], name: "index_recurring_transactions_on_user_id"
  end

  create_table "users", force: :cascade do |t|
    t.string "name", null: false
    t.string "email", null: false
    t.string "password_digest", null: false
    t.string "currency", default: "INR", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "google_uid"
    t.index ["email"], name: "index_users_on_email", unique: true
    t.index ["google_uid"], name: "index_users_on_google_uid", unique: true
  end

  add_foreign_key "account_memberships", "accounts"
  add_foreign_key "account_memberships", "users"
  add_foreign_key "accounts", "users", column: "owner_id"
  add_foreign_key "active_storage_attachments", "active_storage_blobs", column: "blob_id"
  add_foreign_key "active_storage_variant_records", "active_storage_blobs", column: "blob_id"
  add_foreign_key "balance_thresholds", "accounts"
  add_foreign_key "budgets", "accounts"
  add_foreign_key "documents", "users"
  add_foreign_key "expenses", "accounts"
  add_foreign_key "expenses", "recurring_transactions", on_delete: :nullify
  add_foreign_key "expenses", "users"
  add_foreign_key "habit_completions", "habits"
  add_foreign_key "habit_completions", "users"
  add_foreign_key "habit_push_deliveries", "habits", on_delete: :cascade
  add_foreign_key "habits", "users"
  add_foreign_key "notes", "users"
  add_foreign_key "push_subscriptions", "users"
  add_foreign_key "recurring_transactions", "accounts"
  add_foreign_key "recurring_transactions", "users"
end
