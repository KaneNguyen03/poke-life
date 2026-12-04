const VIETNAMESE_MOBILE = /^(?:0|\+84)[35789][0-9]{8}$/;

export function phoneForOrder(value: string): string {
  return value.replaceAll(' ', '');
}

export function isVietnameseMobile(value: string): boolean {
  return VIETNAMESE_MOBILE.test(phoneForOrder(value));
}
