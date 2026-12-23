class HabitCompletion < ApplicationRecord
  MAX_PHOTO_SIZE = 10.megabytes
  ALLOWED_PHOTO_TYPES = %w[image/png image/jpeg image/gif].freeze

  belongs_to :habit
  belongs_to :user
  has_one_attached :proof_photo

  validates :completed_on, presence: true, uniqueness: { scope: :habit_id }
  validate :validate_proof_photo

  def as_api_json
    {
      id: id,
      habit_id: habit_id,
      habit_name: habit&.name,
      completed_on: completed_on,
      notes: notes,
      has_proof_photo: proof_photo.attached?,
      created_at: created_at
    }
  end

  private

  def validate_proof_photo
    return unless proof_photo.attached?

    unless ALLOWED_PHOTO_TYPES.include?(proof_photo.content_type)
      errors.add(:proof_photo, "must be a PNG, JPG, JPEG, or GIF image")
    end

    if proof_photo.byte_size > MAX_PHOTO_SIZE
      errors.add(:proof_photo, "must be 10 MB or smaller")
    end
  end
end
