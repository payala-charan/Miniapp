module Api
  class NotesController < ApplicationController
    before_action :authenticate_user!
    before_action :set_note, only: %i[show update destroy]

    def index
      notes = current_user.notes
                          .by_category(params[:category])
                          .pinned_filter(params[:pinned])
                          .search_query(params[:search])
                          .order(pinned: :desc, updated_at: :desc)

      render json: {
        notes: notes.map(&:as_api_json),
        total_count: notes.size
      }, status: :ok
    end

    def show
      render json: { note: @note.as_api_json }, status: :ok
    end

    def create
      note = current_user.notes.build(note_params)

      if note.save
        render json: { note: note.as_api_json }, status: :created
      else
        render json: { errors: note.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def update
      if @note.update(note_params)
        render json: { note: @note.as_api_json }, status: :ok
      else
        render json: { errors: @note.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def destroy
      @note.destroy!
      render json: { message: "Note deleted successfully" }, status: :ok
    end

    private

    def set_note
      @note = current_user.notes.find(params[:id])
    end

    def note_params
      params.require(:note).permit(:title, :content, :category, :pinned, :color)
    end
  end
end
