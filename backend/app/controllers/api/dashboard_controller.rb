module Api
  class DashboardController < ApplicationController
    before_action :authenticate_user!

    def show
      account = if params[:account_id].present?
                  current_user.accounts.find(params[:account_id])
                else
                  current_user.accounts.order(:id).first
                end

      account&.post_due_recurring!

      summary = account ? account.financial_summary : {
        total_income: 0.0,
        total_expenses: 0.0,
        available_balance: 0.0,
        monthly_savings: 0.0,
        transaction_count: 0
      }

      recent_transactions = if account
                              account.expenses
                                     .order(transaction_date: :desc, id: :desc)
                                     .limit(6)
                                     .map(&:as_api_json)
                            else
                              []
                            end

      today = Date.current
      user_habits = current_user.habits.to_a
      scheduled_today = user_habits.select { |h| h.scheduled_on?(today) }
      completed_today_ids = current_user.habit_completions
                                        .where(completed_on: today, habit_id: scheduled_today.map(&:id))
                                        .pluck(:habit_id)
                                        .to_set
      completed_habits_today = completed_today_ids.size
      pending_habits_today = [scheduled_today.size - completed_habits_today, 0].max

      render json: {
        account: account && {
          id: account.id,
          name: account.name,
          account_type: account.account_type,
          role: account.role_for(current_user)
        },
        financial_overview: summary.merge(currency: current_user.currency || "INR"),
        threshold_alert: account&.evaluate_threshold_alert!(record_notification: false),
        quick_stats: {
          total_documents: Document.where(user_id: current_user.id).count,
          total_notes: Note.where(user_id: current_user.id).count,
          completed_habits_today: completed_habits_today,
          pending_habits_today: pending_habits_today,
          total_habits: user_habits.size
        },
        recent_transactions: recent_transactions
      }, status: :ok
    end
  end
end
