'use client';

import React from 'react';
import { Utensils, Sprout, Hourglass, Sparkles } from 'lucide-react';

export function PerkIcon({ perkId, className = 'w-3.5 h-3.5' }: { perkId: string; className?: string }) {
  switch (perkId) {
    case 'free_food':
      return <Utensils className={className} strokeWidth={1.5} />;
    case 'beginner_friendly':
      return <Sprout className={className} strokeWidth={1.5} />;
    case 'limited_spots':
      return <Hourglass className={className} strokeWidth={1.5} />;
    default:
      return <Sparkles className={className} strokeWidth={1.5} />;
  }
}
