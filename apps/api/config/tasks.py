"""
ClubHub Lightweight Background Job Queue.
Dispatches non-blocking async operations (emails, webhooks, heavy compute,
analytics) to a managed background ThreadPoolExecutor without blocking HTTP workers.
"""

import logging
from concurrent.futures import ThreadPoolExecutor
from typing import Callable, Any

logger = logging.getLogger('clubhub.background_tasks')

_executor: ThreadPoolExecutor = ThreadPoolExecutor(max_workers=4, thread_name_prefix='clubhub_worker')

def enqueue_background_task(func: Callable[..., Any], *args: Any, **kwargs: Any):
    """
    Submits a task to be executed asynchronously in the background worker pool.
    Catches and logs any exceptions so they never crash the main server.
    """
    def _safe_wrapper():
        try:
            return func(*args, **kwargs)
        except Exception as e:
            logger.exception(f"[BACKGROUND_TASK_ERROR] Failed executing {func.__name__}: {e}")

    return _executor.submit(_safe_wrapper)
