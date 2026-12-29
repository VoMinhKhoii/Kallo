export function UserMessageBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] rounded-[18px] rounded-br-sm bg-kallo-hover px-3.5 py-2.5 font-sans-display text-base text-kallo-text leading-[1.45] [overflow-wrap:anywhere]">
        {text}
      </p>
    </div>
  );
}
