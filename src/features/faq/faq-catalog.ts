/** Thứ tự câu hỏi trên trang Hỏi đáp; nội dung ở faq.items.<id>.{q,a}. Mã cũng là neo: /hoi-dap/#mien-phi. */
export const FAQ_ITEMS: ReadonlyArray<{ readonly id: string; readonly anchor: string }> = [
  { id: 'what', anchor: 'lup-machine-la-gi' },
  { id: 'free', anchor: 'mien-phi' },
  { id: 'account', anchor: 'tai-khoan' },
  { id: 'privacy', anchor: 'du-lieu-hoc-sinh' },
  { id: 'where', anchor: 'may-hoc-o-dau' },
  { id: 'offline', anchor: 'mat-mang' },
  { id: 'coding', anchor: 'lap-trinh' },
  { id: 'teacher', anchor: 'giao-va-cham-bai' },
  { id: 'share', anchor: 'luu-va-chia-se' },
  { id: 'shared', anchor: 'may-dung-chung' },
  { id: 'mobile', anchor: 'dien-thoai' },
  { id: 'feedback', anchor: 'gop-y' },
];
