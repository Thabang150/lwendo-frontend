import { getCategoryPath } from '../../utils/categories.js';

export default function CategoryPath({ categoryId, categories, separator = ' / ' }) {
  const path = getCategoryPath(categoryId, categories);
  return path.length
    ? path.map((category) => category.name).join(separator)
    : 'Category unavailable';
}
