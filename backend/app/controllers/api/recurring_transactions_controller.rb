module Api
  class RecurringTransactionsController < ApplicationController
    include AccountScoped

    before_action :set_recurring, only: %i[update destroy]

    def index
      @account.post_due_recurring!
      items = @account.recurring_transactions.order(active: :desc, next_run_on: :asc, id: :asc)
      render json: { recurring_transactions: items.map(&:as_api_json) }, status: :ok
    end

    def create
      item = @account.recurring_transactions.build(recurring_params)
      item.user = current_user
      save_and_render(item, :created)
    end

    def update
      @recurring.assign_attributes(recurring_params)
      save_and_render(@recurring, :ok)
    end

    def destroy
      @recurring.destroy!
      render json: { message: "Recurring transaction deleted" }, status: :ok
    end

    private

    def set_recurring
      @recurring = @account.recurring_transactions.find(params[:id])
    end

    def save_and_render(item, status)
      if item.save
        @account.post_due_recurring!
        render json: { recurring_transaction: item.reload.as_api_json }, status: status
      else
        render json: { errors: item.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def recurring_params
      raw = params.require(:recurring_transaction).permit(
        :title, :amount, :transaction_type, :category, :description,
        :frequency, :start_date, :end_date, :active
      )
      raw[:name] = raw.delete(:title) if raw.key?(:title)
      raw
    end
  end
end
