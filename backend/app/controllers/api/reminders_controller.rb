module Api
  # Daily digest for the bell menu: what still needs attention today.
  class RemindersController < ApplicationController
    before_action :authenticate_user!

    UPCOMING_DAYS = 7

    def show
      today = Date.current
      account = if params[:account_id].present?
                  current_user.accounts.find(params[:account_id])
                else
                  current_user.accounts.order(:id).first
                end
      account&.post_due_recurring!

      render json: {
        date: today,
        habits: pending_habits(today),
        upcoming: account ? upcoming_payments(account, today) : [],
        budgets: account ? budgets_needing_attention(account) : [],
        balance_alert: balance_alert(account)
      }, status: :ok
    end

    private

    def pending_habits(today)
      current_user.pending_habits(today).map do |habit|
        { id: habit.id, name: habit.name, reminder_time: habit.reminder_time.presence, color: habit.color }
      end
    end

    def upcoming_payments(account, today)
      account.recurring_transactions
             .where(active: true, next_run_on: today..(today + UPCOMING_DAYS.days))
             .order(:next_run_on)
             .map(&:as_api_json)
    end

    def budgets_needing_attention(account)
      spending = Budget.month_spending(account)
      account.budgets.map { |b| b.as_api_json(spending.fetch(b.category, 0)) }
             .reject { |b| b[:status] == "ok" }
             .sort_by { |b| -b[:percent] }
    end

    def balance_alert(account)
      alert = account&.evaluate_threshold_alert!(record_notification: false)
      alert if alert && alert[:triggered]
    end
  end
end
