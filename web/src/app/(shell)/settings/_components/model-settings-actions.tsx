"use client";

import { FlaskConical, LoaderCircle, Save } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

type ModelSettingsActionsProps = {
  canTestText: boolean;
  canTestImage: boolean;
  canTestVideo: boolean;
  formId: string;
};

/** 渲染模型设置的保存与测试动作，提交期间锁定按钮并给出明确反馈。 */
export default function ModelSettingsActions({
  canTestText,
  canTestImage,
  canTestVideo,
  formId,
}: ModelSettingsActionsProps) {
  const [testingTarget, setTestingTarget] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const tests = [
    { target: "text", label: "测试文本", enabled: canTestText },
    { target: "image", label: "测试图片", enabled: canTestImage },
    { target: "video", label: "测试视频", enabled: canTestVideo },
  ];

  return (
    <div className="flex flex-col gap-2 sm:flex-row lg:flex-wrap lg:justify-end">
      <Button
        type="submit"
        form={formId}
        disabled={saving || testingTarget !== null}
        aria-busy={saving}
        onClick={() => setSaving(true)}
      >
        {saving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
        {saving ? "保存中…" : "保存配置"}
      </Button>
      {tests.map((test) => (
        <form
          key={test.target}
          action="/settings/test"
          method="post"
          onSubmit={() => setTestingTarget(test.target)}
        >
          <input type="hidden" name="target" value={test.target} />
          <Button
            type="submit"
            variant="outline"
            disabled={!test.enabled || saving || testingTarget !== null}
            aria-busy={testingTarget === test.target}
          >
            {testingTarget === test.target ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <FlaskConical aria-hidden="true" />
            )}
            {testingTarget === test.target ? "测试中…" : test.label}
          </Button>
        </form>
      ))}
    </div>
  );
}
