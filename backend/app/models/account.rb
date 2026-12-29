class Account < ApplicationRecord
  ACCOUNT_TYPES = %w[personal shared].freeze

  belongs_to :owner, class_name: "User"
  has_many :account_memberships, dependent: :destroy
  has_many :members, through: :account_memberships, source: :user
  has_many :expenses, dependent: :destroy
  has_many :recurring_transactions, dependent: :destroy
  has_many :budgets, dependent: :destroy
  has_one :balance_threshold, dependent: :destroy

  validates :name, presence: true, length: { maximum: 100 }
  validates :account_type, inclusion: { in: ACCOUNT_TYPES }

  def role_for(user)
    account_memberships.find_by(user_id: user.id)&.role
  end

  def editable_by?(user)
    %w[owner editor].include?(role_for(user))
  end

  def owned_by?(user)
    role_for(user) == "owner"
  end

  # Called whenever an account's money data is read, so schedules catch up
  # without needing a background worker.
  def post_due_recurring!
    recurring_transactions.due.find_each(&:post_due!)
  end

  # Returns an alert only when this expense pushes its budget into a worse state.
  def budget_alert_for(expense)
    return unless expense.transaction_type == "expense"
    return unless expense.transaction_date.between?(Date.current.beginning_of_month, Date.current.end_of_month)

    budget = budgets.find_by(category: expense.category)
    return unless budget

    spent = Budget.month_spending(self).fetch(budget.category, 0)
    status = budget.status_for(spent)
    return if status == "ok" || status == budget.status_for(spent - expense.amount)

    details = budget.as_api_json(spent)
    message = if status == "over"
                "#{budget.category} has used its full monthly budget (#{details[:percent].round}%)."
              else
                "#{budget.category} has used #{details[:percent].round}% of its monthly budget."
              end
    details.merge(message: message)
  end

  def financial_summary
    income = expenses.where(transaction_type: "income").sum(:amount).to_f
    spent = expenses.where(transaction_type: "expense").sum(:amount).to_f
    balance = (income - spent).round(2)

    month_start = Date.current.beginning_of_month
    month_end = Date.current.end_of_month
    month_scope = expenses.where(transaction_date: month_start..month_end)
    month_income = month_scope.where(transaction_type: "income").sum(:amount).to_f
    month_spent = month_scope.where(transaction_type: "expense").sum(:amount).to_f

    {
      total_income: income.round(2),
      total_expenses: spent.round(2),
      available_balance: balance,
      monthly_savings: (month_income - month_spent).round(2),
      transaction_count: expenses.count
    }
  end

  # Evaluates threshold alert and avoids repeatedly firing notifications
  # unless the balance dropped below threshold for the first time or dropped further.
  def evaluate_threshold_alert!(record_notification: false)
    threshold = balance_threshold
    return nil unless threshold&.is_active?

    current_balance = financial_summary[:available_balance]
    min_balance = threshold.minimum_balance.to_f

    if current_balance <= min_balance
      already_alerted_for_this_or_lower =
        threshold.last_alerted_at.present? &&
        threshold.last_alerted_balance.present? &&
        current_balance >= threshold.last_alerted_balance.to_f

      should_notify = !already_alerted_for_this_or_lower

      if record_notification && should_notify
        threshold.update!(
          last_alerted_at: Time.current,
          last_alerted_balance: current_balance
        )
      end

      {
        triggered: true,
        should_notify: should_notify,
        minimum_balance: min_balance,
        current_balance: current_balance,
        message: "Available balance (₹#{format('%.2f', current_balance)}) is at or below your threshold (₹#{format('%.2f', min_balance)})."
      }
    else
      if threshold.last_alerted_at.present?
        threshold.update!(last_alerted_at: nil, last_alerted_balance: nil)
      end
      {
        triggered: false,
        should_notify: false,
        minimum_balance: min_balance,
        current_balance: current_balance
      }
    end
  end
end
