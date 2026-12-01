import catMinumanImg from '../assets/images/cat_minuman_visual_1796092621115.jpg';
import catRokokImg from '../assets/images/cat_rokok_visual_1796092621568.jpg';
import catRumahImg from '../assets/images/cat_rumah_visual_1796091049807.jpg';
import catSembakoImg from '../assets/images/cat_sembako_visual_1796091049260.jpg';
import catSnackImg from '../assets/images/cat_snack_visual_1796092620902.jpg';
import storeHeroBannerImg from '../assets/images/store_hero_banner_1796091049120.jpg';
import { Category } from '../types/pos';

export const STORE_HERO_BANNER = storeHeroBannerImg;

export interface CategoryStyle {
  image: string;
  pillActive: string;
  pillIdle: string;
  accentBar: string;
  softBg: string;
  textColor: string;
  borderColor: string;
  cardHover: string;
  plusHover: string;
}

export const CATEGORY_STYLES: Record<Category, CategoryStyle> = {
  Sembako: {
    image: catSembakoImg,
    pillActive: 'bg-emerald-600 text-white border border-emerald-600 shadow-sm',
    pillIdle:
      'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300',
    accentBar: 'bg-gradient-to-r from-emerald-500 to-teal-500',
    softBg: 'bg-emerald-50',
    textColor: 'text-emerald-700',
    borderColor: 'border-emerald-200',
    cardHover: 'hover:border-emerald-400 hover:bg-emerald-50/30',
    plusHover: 'group-hover:bg-emerald-600 group-hover:text-white',
  },
  Minuman: {
    image: catMinumanImg,
    pillActive: 'bg-sky-600 text-white border border-sky-600 shadow-sm',
    pillIdle:
      'bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 hover:border-sky-300',
    accentBar: 'bg-gradient-to-r from-sky-500 to-cyan-500',
    softBg: 'bg-sky-50',
    textColor: 'text-sky-700',
    borderColor: 'border-sky-200',
    cardHover: 'hover:border-sky-400 hover:bg-sky-50/30',
    plusHover: 'group-hover:bg-sky-600 group-hover:text-white',
  },
  'Makanan Ringan': {
    image: catSnackImg,
    pillActive: 'bg-amber-600 text-white border border-amber-600 shadow-sm',
    pillIdle:
      'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 hover:border-amber-300',
    accentBar: 'bg-gradient-to-r from-amber-500 to-orange-500',
    softBg: 'bg-amber-50',
    textColor: 'text-amber-800',
    borderColor: 'border-amber-200',
    cardHover: 'hover:border-amber-400 hover:bg-amber-50/30',
    plusHover: 'group-hover:bg-amber-600 group-hover:text-white',
  },
  Rokok: {
    image: catRokokImg,
    pillActive: 'bg-indigo-600 text-white border border-indigo-600 shadow-sm',
    pillIdle:
      'bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 hover:border-indigo-300',
    accentBar: 'bg-gradient-to-r from-indigo-500 to-violet-500',
    softBg: 'bg-indigo-50',
    textColor: 'text-indigo-700',
    borderColor: 'border-indigo-200',
    cardHover: 'hover:border-indigo-400 hover:bg-indigo-50/30',
    plusHover: 'group-hover:bg-indigo-600 group-hover:text-white',
  },
  'Kebutuhan Rumah': {
    image: catRumahImg,
    pillActive: 'bg-teal-600 text-white border border-teal-600 shadow-sm',
    pillIdle:
      'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 hover:border-teal-300',
    accentBar: 'bg-gradient-to-r from-teal-500 to-emerald-500',
    softBg: 'bg-teal-50',
    textColor: 'text-teal-700',
    borderColor: 'border-teal-200',
    cardHover: 'hover:border-teal-400 hover:bg-teal-50/30',
    plusHover: 'group-hover:bg-teal-600 group-hover:text-white',
  },
};
