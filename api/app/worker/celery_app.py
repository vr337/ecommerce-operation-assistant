from celery import Celery

from app.core.config import get_settings

settings = get_settings()

celery_app = Celery("ecommerce_operation",
                    broker=settings.redis_url,
                    backend=settings.redis_url,
                    include=["app.worker.tasks"])

celery_app.conf.update(
    task_default_queue=settings.celery_task_default_queue, # 队列的名称
    task_routes={
        "generation.*":{"queue":settings.celery_task_default_queue}
    },# 设置默认队列
    task_track_started=True, # 开启任务开始时记录时间戳
    task_acks_late=True, # 开启任务确认延迟
    task_reject_on_worker_lost=True, # 开启任务拒绝策略
    worker_prefetch_multiplier=1, # 设置每个 Worker 的预取数量
)

# 启动 uv run celery -A app.worker.celery_app:celery_app worker --loglevel=info --pool=solo -Q generation
