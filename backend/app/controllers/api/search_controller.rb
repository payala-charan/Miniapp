module Api
  class SearchController < ApplicationController
    before_action :authenticate_user!

    LIMIT = 5

    def show
      query = params[:q].to_s.strip
      return render json: { transactions: [], notes: [], documents: [], habits: [] } if query.length < 2

      transactions = Expense.where(account_id: current_user.accounts.select(:id))
                            .search_query(query)
                            .includes(:user)
                            .order(transaction_date: :desc, id: :desc)
                            .limit(LIMIT)
      habits = current_user.habits
                           .where("name ILIKE ?", "%#{Habit.sanitize_sql_like(query)}%")
                           .order(:name)
                           .limit(LIMIT)

      render json: {
        transactions: transactions.map(&:as_api_json),
        notes: current_user.notes.search_query(query).order(updated_at: :desc).limit(LIMIT)
                           .map { |n| { id: n.id, title: n.title, category: n.category } },
        documents: current_user.documents.search_query(query).order(created_at: :desc).limit(LIMIT)
                               .map { |d| { id: d.id, title: d.title, category: d.category } },
        habits: habits.map { |h| { id: h.id, name: h.name } }
      }, status: :ok
    end
  end
end
