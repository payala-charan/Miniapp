class Budget < ApplicationRecord
  WARNING_PERCENT = 80

  belongs_to :account

  validates :category, presence: true, length: { maximum: 60 }, uniqueness: { scope: :account_id }
  validates :monthly_limit, presence: true, numericality: { greater_than: 0 }

  def self.month_spending(account, date = Date.current)
    account.expenses
           .where(transaction_type: "expense", transaction_date: date.all_month)
           .group(:category)
           .sum(:amount)
  end

  def status_for(spent)
    percent = spent.to_d / monthly_limit * 100
    return "over" if percent >= 100

    percent >= WARNING_PERCENT ? "warning" : "ok"
  end

  def as_api_json(spent)
    {
      id: id,
      category: category,
      monthly_limit: monthly_limit.to_f,
      spent: spent.to_f.round(2),
      remaining: (monthly_limit - spent.to_d).to_f.round(2),
      percent: (spent.to_d / monthly_limit * 100).to_f.round(1),
      status: status_for(spent)
    }
  end
end
