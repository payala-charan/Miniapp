class CreateAccountMemberships < ActiveRecord::Migration[7.2]
  def change
    create_table :account_memberships do |t|
      t.references :account, null: false, foreign_key: true
      t.references :user, null: false, foreign_key: true
      t.string :role, null: false, default: "owner"

      t.timestamps
    end

    add_index :account_memberships, %i[account_id user_id], unique: true
  end
end
