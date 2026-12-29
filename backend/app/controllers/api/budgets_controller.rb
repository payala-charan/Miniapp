module Api
  class BudgetsController < ApplicationController
    include AccountScoped

    before_action :set_budget, only: %i[update destroy]

    def index
      @account.post_due_recurring!
      spending = Budget.month_spending(@account)
      budgets = @account.budgets.order(:category).map { |b| b.as_api_json(spending.fetch(b.category, 0)) }

      render json: {
        month: Date.current.strftime("%B %Y"),
        budgets: budgets,
        total_limit: budgets.sum { |b| b[:monthly_limit] }.round(2),
        total_spent: budgets.sum { |b| b[:spent] }.round(2)
      }, status: :ok
    end

    def create
      save_and_render(@account.budgets.build(budget_params), :created)
    end

    def update
      @budget.assign_attributes(budget_params)
      save_and_render(@budget, :ok)
    end

    def destroy
      @budget.destroy!
      render json: { message: "Budget deleted" }, status: :ok
    end

    private

    def set_budget
      @budget = @account.budgets.find(params[:id])
    end

    def save_and_render(budget, status)
      if budget.save
        spent = Budget.month_spending(@account).fetch(budget.category, 0)
        render json: { budget: budget.as_api_json(spent) }, status: status
      else
        render json: { errors: budget.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def budget_params
      params.require(:budget).permit(:category, :monthly_limit)
    end
  end
end
