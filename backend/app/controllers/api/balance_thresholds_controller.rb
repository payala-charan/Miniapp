module Api
  class BalanceThresholdsController < ApplicationController
    before_action :authenticate_user!
    before_action :set_account

    def show
      threshold = @account.balance_threshold
      render json: {
        balance_threshold: threshold && serialize_threshold(threshold),
        threshold_alert: @account.evaluate_threshold_alert!(record_notification: false)
      }, status: :ok
    end

    def upsert
      unless @account.editable_by?(current_user)
        return render json: { error: "You do not have permission to configure threshold alerts." }, status: :forbidden
      end

      threshold = @account.balance_threshold || @account.build_balance_threshold
      threshold.assign_attributes(threshold_params)
      # Reset alert deduplication state when user updates the threshold configuration
      threshold.last_alerted_at = nil
      threshold.last_alerted_balance = nil

      if threshold.save
        render json: {
          balance_threshold: serialize_threshold(threshold),
          threshold_alert: @account.evaluate_threshold_alert!(record_notification: true)
        }, status: :ok
      else
        render json: { errors: threshold.errors.full_messages }, status: :unprocessable_entity
      end
    end

    private

    def set_account
      @account = current_user.accounts.find(params[:account_id])
    end

    def threshold_params
      params.require(:balance_threshold).permit(:minimum_balance, :is_active)
    end

    def serialize_threshold(threshold)
      {
        id: threshold.id,
        account_id: threshold.account_id,
        minimum_balance: threshold.minimum_balance.to_f,
        is_active: threshold.is_active,
        last_alerted_at: threshold.last_alerted_at
      }
    end
  end
end
