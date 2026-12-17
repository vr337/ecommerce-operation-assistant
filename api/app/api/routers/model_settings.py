from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.routers.auth import require_edit_permission
from app.db.session import get_db
from app.models import User
from app.schemas import (
    EffectiveModelSettingsResponse,
    ModelSettingsRead,
    ModelSettingsTestRequest,
    ModelSettingsTestResult,
    ModelSettingsUpdate,
)
from app.services.model_settings import (
    build_effective_model_settings,
    get_runtime_model_settings,
    read_model_settings,
    update_model_settings,
)
from app.services.model_settings_testing import run_model_settings_test

router = APIRouter(prefix='/model-settings', tags=['model-settings'])
SessionDep = Annotated[Session, Depends(get_db)]
EditorDep = Annotated[User, Depends(require_edit_permission)]


# 查询模型配置
@router.get('', response_model=ModelSettingsRead)
def get_model_settings(db: SessionDep, _current_user: EditorDep) -> dict:
    workspace_id= db.info.get("workspace_id")
    return read_model_settings(workspace_id, db)


# 查询运行时生效模型配置
@router.get('/effective', response_model=EffectiveModelSettingsResponse)
def get_effective_model_settings(db: SessionDep, _current_user: EditorDep) -> dict:
    workspace_id = db.info.get("workspace_id")
    return build_effective_model_settings(workspace_id or 0, db)

# 修改模型配置
@router.patch('', response_model=ModelSettingsRead)
def patch_model_settings(payload: ModelSettingsUpdate, db: SessionDep, _current_user: EditorDep) -> dict:
    return update_model_settings(db.info.get("workspace_id"),payload.model_dump(exclude_unset=True), db)


# 模型测试
@router.post('/test', response_model=ModelSettingsTestResult)
def test_model_settings(payload: ModelSettingsTestRequest, db: SessionDep, _current_user: EditorDep) -> dict:
    workspace_id = db.info.get("workspace_id")
    effective = build_effective_model_settings(workspace_id or 0, db)
    if not effective[payload.target]["can_test"]:
        raise HTTPException(status_code=409, detail="配置尚未保存到数据库，无法测试。")
    settings = get_runtime_model_settings(workspace_id=workspace_id, db=db)
    return run_model_settings_test(payload.target, settings)



