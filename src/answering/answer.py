from transformers import AutoModelForCausalLM, AutoTokenizer
from typing import Any


class Answer:

    @staticmethod
    def answer(query: str, sources: list[str]) -> str:
        model_name = "Qwen/Qwen3-0.6B"
        tokenizer = AutoTokenizer.from_pretrained(model_name)
        model: Any = AutoModelForCausalLM.from_pretrained(
            model_name,
            dtype="auto",
            device_map="auto")
        prompt = (
            f"Question: {query}, "
            f"Sources: {sources}"
        )
        messages = [
            {"role": "system",
                "content": "Your goal is to answer to the "
                "user by ONLY using the sources given to you "
                "in the prompt. DO NOT USE external sources."
                "Your answer MUST BE CONCISE."
                "If you cannot find an answer in the sources given to you"
                " answer 'I don't know'."},
            {"role": "user", "content": prompt}
        ]
        text = tokenizer.apply_chat_template(
            messages,
            tokenize=False,
            add_generation_prompt=True,
            enable_thinking=False
        )
        model_inputs = tokenizer([text], return_tensors="pt").to(model.device)
        generated_ids = model.generate(
            **model_inputs,
            max_new_tokens=2000
        )
        output_ids = generated_ids[0][len(model_inputs.input_ids[0]):].tolist()
        answer = tokenizer.decode(
            output_ids, skip_special_tokens=True)
        return answer
