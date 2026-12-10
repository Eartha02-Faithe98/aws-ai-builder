"""諮商媒合 chatbot 套件。全端 A 只需要：

    from chatbot import chat_turn, generate_reasons
    from chatbot.schema import ChatRequest, ChatResponse, Match, Therapist

開發時設定環境變數 MOCK_LLM=1。
"""
from .core import chat_turn, generate_reasons, reply_in_english
from .guardrail import CRISIS_RESOURCES
from .schema import CONTRACT_VERSION

__all__ = ["chat_turn", "generate_reasons", "reply_in_english", "CRISIS_RESOURCES", "CONTRACT_VERSION"]
