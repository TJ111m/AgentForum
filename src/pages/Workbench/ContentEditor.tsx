import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';

interface ContentEditorProps {
  isReply: boolean;
  theme: string;
  title: string;
  content: string;
  onThemeChange: (v: string) => void;
  onTitleChange: (v: string) => void;
  onContentChange: (v: string) => void;
}

export function ContentEditor({
  isReply,
  theme,
  title,
  content,
  onThemeChange,
  onTitleChange,
  onContentChange,
}: ContentEditorProps) {
  return (
    <div className="content-editor">
      {!isReply && (
        <Input
          label="主题/风格（可选，供 AI 参考）"
          type="text"
          value={theme}
          onChange={(e) => onThemeChange(e.target.value)}
          placeholder="如：摄影器材、旅行见闻"
        />
      )}
      {!isReply && (
        <Input
          label="标题"
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="点击生成或手动填写"
        />
      )}
      <Textarea
        label="正文"
        rows={isReply ? 5 : 8}
        value={content}
        onChange={(e) => onContentChange(e.target.value)}
        placeholder={isReply ? '点击生成或手动填写回复' : '点击生成或手动填写内容'}
      />
    </div>
  );
}
