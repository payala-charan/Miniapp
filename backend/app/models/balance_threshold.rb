class BalanceThreshold < ApplicationRecord
  belongs_to :account

  validates :minimum_balance, presence: true, numericality: { greater_than_or_equal_to: 0 }
  validates :account_id, uniqueness: true
end
