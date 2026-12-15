import json

from app.services.llm import create_json_chat_completion


def test_create_json_chat_completion():
    messages = [
        {
            "role":"system",
            "content":"你是一个擅长讲冷笑话的AI助手,响应数据一直都是一个 JSON object."
        },
        {
            "role":"user",
            "content":"为什么程序员不喜欢在户外工作？"
        }
    ]

    parsed,response_json = create_json_chat_completion(messages)
    print(json.dumps(parsed, indent=4, ensure_ascii=False))
    print("~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~")
    print(json.dumps(response_json, indent=4, ensure_ascii=False))
    assert  True