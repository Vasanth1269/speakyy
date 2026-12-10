import React from 'react';

export const RouteLoading: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] text-[var(--text-primary)]">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-[var(--text-secondary)] font-medium">Loading Speake...</p>
      </div>
    </div>
  );
};

export default RouteLoading;
