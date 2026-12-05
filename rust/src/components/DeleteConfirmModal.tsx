import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { MovieRecord } from '../types';

const DeleteConfirmModal = ({
  movie,
  onClose,
  onConfirm
}: {
  movie: MovieRecord | null;
  onClose: () => void;
  onConfirm: () => void;
}) => {
  if (!movie) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-shell max-w-sm p-8 text-center">
        <div className="flex flex-col items-center gap-5">
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'rgba(224,122,122,0.12)', border: '1px solid rgba(224,122,122,0.3)' }}
          >
            <AlertTriangle size={26} style={{ color: '#e07a7a' }} />
          </div>

          <div>
            <h3 className="text-subheading text-ink mb-2">确认删除记录？</h3>
            <p className="text-[13px] text-muted leading-relaxed">
              即将删除 <span className="text-ink">《{movie.title}》{movie.season ? `（第 ${movie.season} 季）` : ''}</span>
              <br />此操作无法撤销。
            </p>
          </div>

          <div className="flex gap-3 w-full pt-1">
            <button onClick={onClose} className="btn-glass flex-1 !py-3">取消</button>
            <button
              onClick={onConfirm}
              className="flex-1 !py-3 rounded-2xl text-[14px] font-medium transition-all duration-500 ease-glass hover:-translate-y-0.5"
              style={{
                backgroundColor: 'rgba(224,122,122,0.9)',
                color: '#1a0505',
                boxShadow: '0 12px 32px rgba(224,122,122,0.22)',
              }}
            >
              确认删除
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeleteConfirmModal;
