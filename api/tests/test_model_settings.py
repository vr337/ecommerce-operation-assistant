# 测试用例
from app.db.session import SessionLocal
from app.services.model_settings import read_model_settings, get_runtime_model_settings, update_model_settings


def test_read_model_settings():
    # 1.准备测试目标所需参数
    workspace_id = 1
    # 2.调用测试目标，获取返回值 actual
    actual = read_model_settings(workspace_id)
    # 3.断言
    assert actual.get("text").get("model") == 'deepseek-flash'

def test_get_runtime_model_settings():
    actual = get_runtime_model_settings(1)
    print(actual.llm_api_key)
    assert actual.llm_model == 'deepseek-flash'

def test_update_model_settings():
    workspace_id = 1
    payload = {
        "text": {
            "base_url": "https://api.deepseek.ai/v1",
            "model": "deepseek-flash",
            "api_key": "xixixi"
        }
    }
    with SessionLocal() as db:
        result = update_model_settings(workspace_id, payload,db)
        assert result.get("text").get("model") == "deepseek-flash"