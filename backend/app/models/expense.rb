class Expense < ApplicationRecord
  TRANSACTION_TYPES = %w[expense income].freeze

  belongs_to :account
  belongs_to :user, optional: true
  belongs_to :recurring_transaction, optional: true

  alias_attribute :title, :name

  validates :name, presence: true, length: { maximum: 140 }
  validates :amount, presence: true, numericality: { greater_than: 0 }
  validates :transaction_type, presence: true, inclusion: { in: TRANSACTION_TYPES }
  validates :category, presence: true, length: { maximum: 60 }
  validates :transaction_date, presence: true

  scope :by_type, ->(type) { type.present? ? where(transaction_type: type) : all }
  scope :by_category, ->(category) { category.present? ? where(category: category) : all }
  scope :from_date, ->(date) { date.present? ? where("transaction_date >= ?", date) : all }
  scope :to_date, ->(date) { date.present? ? where("transaction_date <= ?", date) : all }
  scope :search_query, lambda { |query|
    return all if query.blank?

    term = "%#{sanitize_sql_like(query.to_s.strip)}%"
    where("name ILIKE :q OR description ILIKE :q OR category ILIKE :q", q: term)
  }

  def as_api_json
    {
      id: id,
      title: name,
      name: name,
      amount: amount.to_f,
      transaction_type: transaction_type,
      category: category,
      description: description,
      transaction_date: transaction_date,
      account_id: account_id,
      user_id: user_id,
      created_by: user&.name,
      recurring: recurring_on.present?,
      created_at: created_at,
      updated_at: updated_at
    }
  end
end
