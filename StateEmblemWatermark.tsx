import React from 'react';

export function StateEmblemWatermark() {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 -z-10 flex items-center justify-center overflow-hidden p-6 select-none"
    >
      <img
        src="/assets/aistudio/images_7190501d.png"
        alt=""
        draggable={false}
        className="h-[68vh] max-h-[760px] w-auto max-w-[85vw] object-contain opacity-[0.085] mix-blend-multiply saturate-75 sm:h-[76vh] md:h-[82vh] dark:opacity-[0.075] dark:invert dark:mix-blend-screen"
      />
    </div>
  );
}
