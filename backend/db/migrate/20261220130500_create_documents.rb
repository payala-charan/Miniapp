class CreateDocuments < ActiveRecord::Migration[7.2]
  def change
    create_table :documents do |t|
      t.references :user, null: false, foreign_key: true
      t.string :title, null: false
      t.string :category, null: false, default: "General"
      t.text :description

      t.timestamps
    end

    add_index :documents, %i[user_id category]
    add_index :documents, %i[user_id created_at]
  end
end
