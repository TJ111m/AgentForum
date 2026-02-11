import { useState, useEffect } from 'react';
import { Card } from '../../components/Card';
import { useToast } from '../../components/Toast';
import { Textarea } from '../../components/ui/Textarea';
import { Button } from '../../components/ui/Button';
import { useForumInfo, useSaveForumInfo } from '../../hooks/useApi';

export function ForumInfo() {
  const toast = useToast();
  const { data: savedInfo = '', isLoading, error, refetch } = useForumInfo();
  const save = useSaveForumInfo();
  const [text, setText] = useState('');

  useEffect(() => {
    if (savedInfo !== undefined && savedInfo !== null) setText(String(savedInfo));
  }, [savedInfo]);

  const handleSave = async () => {
    try {
      await save.mutateAsync(text);
      toast('已保存');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  if (error) {
    return (
      <Card title="论坛基础信息">
        <p className="error">加载失败：{(error as Error).message}</p>
        <Button variant="secondary" onClick={() => refetch()}>重试</Button>
      </Card>
    );
  }

  return (
    <Card
      title="论坛基础信息"
      desc="这里填写论坛/社区的背景、规则、常见话题、语言风格等。AI 生成主题/回复时会自动参考该信息。"
    >
      <Textarea
        label="基础信息"
        rows={10}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="例如：这是一个摄影论坛，偏器材讨论；禁广告；鼓励贴实拍参数..."
        disabled={isLoading}
      />
      <div style={{ marginTop: 16 }}>
        <Button
          variant="primary"
          onClick={handleSave}
          disabled={save.isPending || isLoading}
        >
          {save.isPending ? '保存中…' : '保存'}
        </Button>
      </div>
    </Card>
  );
}
