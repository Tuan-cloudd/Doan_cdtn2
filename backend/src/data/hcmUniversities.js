const hcmUniversities = [
  'Trường Đại học An Giang',
  'Trường Đại học Bách khoa - Đại học Quốc gia TP. Hồ Chí Minh',
  'Trường Đại học Công nghệ Thông tin - Đại học Quốc gia TP. Hồ Chí Minh',
  'Trường Đại học Công nghiệp TP. Hồ Chí Minh',
  'Trường Đại học Công nghệ Sài Gòn',
  'Trường Đại học Khoa học Tự nhiên - Đại học Quốc gia TP. Hồ Chí Minh',
  'Trường Đại học Khoa học Xã hội và Nhân văn - Đại học Quốc gia TP. Hồ Chí Minh',
  'Trường Đại học Kinh tế - Luật - Đại học Quốc gia TP. Hồ Chí Minh',
  'Trường Đại học Mở TP. Hồ Chí Minh',
  'Trường Đại học Nguyễn Tất Thành',
  'Trường Đại học Hoa Sen',
  'Trường Đại học Hùng Vương',
  'Trường Đại học Hutech',
  'Trường Đại học Kinh tế TP. Hồ Chí Minh',
  'Trường Đại học Luật TP. Hồ Chí Minh',
  'Trường Đại học Ngoại thương',
  'Trường Đại học Nông Lâm TP. Hồ Chí Minh',
  'Trường Đại học RMIT Việt Nam',
  'Trường Đại học Sài Gòn',
  'Trường Đại học Sư phạm Kỹ thuật TP. Hồ Chí Minh',
  'Trường Đại học Sư phạm TP. Hồ Chí Minh',
  'Trường Đại học Tài chính - Marketing',
  'Trường Đại học Văn Lang',
  'Trường Đại học Văn Hiến',
  'Trường Đại học Y Dược TP. Hồ Chí Minh',
  'Trường Đại học Y khoa Phạm Ngọc Thạch',
  'Học viện Công nghệ Bưu chính Viễn thông',
  'Học viện Hàng không Việt Nam',
  'Viện Đại học Mở Hà Nội'
];

export function isValidUniversity(name) {
  if (typeof name !== 'string' || !name.trim()) return name === '';
  return hcmUniversities.includes(name.trim());
}

export function searchUniversities(query = '') {
  const normalized = normalizeSearchText(query);
  const compact = normalized.replace(/\s+/g, '');
  return hcmUniversities
    .filter((name) => {
      if (!normalized) return true;
      const nameNormalized = normalizeSearchText(name);
      return nameNormalized.includes(normalized)
        || nameNormalized.replace(/\s+/g, '').includes(compact);
    })
    .sort((a, b) => a.localeCompare(b, 'vi'));
}

export function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
