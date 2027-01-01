import React from 'react';
import {
  Briefcase,
  Clock,
  Code2,
  Factory,
  Hammer,
  Package,
  TrendingUp,
  Truck,
  Utensils,
  Wrench,
} from 'lucide-react';

interface CategoryIconProps {
  iconKey: string;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  iconKey,
  className = 'w-5 h-5',
}) => {
  switch (iconKey) {
    case 'truck':
      return <Truck className={className} />;
    case 'factory':
      return <Factory className={className} />;
    case 'hammer':
      return <Hammer className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'utensils':
      return <Utensils className={className} />;
    case 'package':
      return <Package className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'trending':
      return <TrendingUp className={className} />;
    case 'code':
      return <Code2 className={className} />;
    default:
      return <Briefcase className={className} />;
  }
};
