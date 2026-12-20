'use client'

// 會刪除資料的按鈕：送出前先確認
export default function ConfirmSubmit({ label, confirm }: { label: string; confirm: string }) {
  return (
    <button
      type="submit"
      onClick={(e) => {
        if (!window.confirm(confirm)) e.preventDefault()
      }}
      className="text-sm text-muted underline underline-offset-4 hover:text-foreground"
    >
      {label}
    </button>
  )
}
