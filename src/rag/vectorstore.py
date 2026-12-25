import time
from pinecone import Pinecone , ServerlessSpec
from langchain_pinecone import PineconeEmbeddings, PineconeVectorStore
from core.config import get_settings

settings = get_settings()


_embeddings = None
_vectorstore = None


EMBEDDING_DIMENSIONS = {
    "multilingual-e5-large": 1024,
    "llama-text-embed-v2": 1024,
    "text-embedding-3-small": 1536,
    "text-embedding-3-large": 3072,
    "text-embedding-ada-002": 1536,
    "all-minilm-l6-v2": 384,
}


def get_embedding_dimension(model_name: str | None = None) -> int:
    name = (model_name or settings.embedding_model or "").strip()
    if not name:
        raise RuntimeError("Embedding model is not configured")

    normalized = name.lower()
    if normalized in EMBEDDING_DIMENSIONS:
        return EMBEDDING_DIMENSIONS[normalized]

    for key, dim in EMBEDDING_DIMENSIONS.items():
        if key in normalized:
            return dim

    raise ValueError(
        f"Unsupported embedding model '{name}' for Pinecone. "
        "Add the matching dimension to EMBEDDING_DIMENSIONS."
    )



def get_embeddings():
    global _embeddings
    if _embeddings is None:
        if not settings.pinecone_api_key:
            raise RuntimeError("PINECONE_API_KEY is missing")
        _embeddings = PineconeEmbeddings(
            model=settings.embedding_model,
            pinecone_api_key=settings.pinecone_api_key,
        )
    return _embeddings




def ensure_index():
    if not settings.pinecone_api_key:
        raise RuntimeError("PINECONE_API_KEY is missing")

    pc = Pinecone(api_key=settings.pinecone_api_key)
    index_name = settings.pinecone_index_name
    desired_dim = get_embedding_dimension()

    if pc.has_index(index_name):
        info = pc.describe_index(index_name)
        if info.dimension == desired_dim:
            return pc.Index(index_name)
        pc.delete_index(name=index_name)

    pc.create_index(
        name=index_name,
        dimension=desired_dim,
        metric="cosine",
        spec=ServerlessSpec(cloud="aws", region="us-east-1"),
    )
    while not pc.describe_index(index_name).status["ready"]:
        time.sleep(1)

    return pc.Index(index_name)



def get_vectorstore():
    global _vectorstore
    if _vectorstore is None:
        index = ensure_index()
        _vectorstore = PineconeVectorStore(
            index=index,
            embedding=get_embeddings(),
            namespace=settings.pinecone_namespace,
        )
    return _vectorstore



def get_retriever():
    return get_vectorstore().as_retriever(search_kwargs={"k": settings.top_k})

def add_documents(chunks):
    store = get_vectorstore()
    return store.add_documents(chunks)


def clear_kb() -> None:
    index = ensure_index()
    index.delete(delete_all=True, namespace=settings.pinecone_namespace)


def get_kb_documents() -> list[dict]:
    from collections import Counter
    from pathlib import Path

    index = ensure_index()
    ns = settings.pinecone_namespace
    ids: list[str] = []
    for batch in index.list(namespace=ns):
        if isinstance(batch, str):
            ids.append(batch)
        else:
            ids.extend(batch)

    if not ids:
        return []

    counts: Counter[str] = Counter()
    for i in range(0, len(ids), 100):
        resp = index.fetch(ids=ids[i : i + 100], namespace=ns)
        vectors = getattr(resp, "vectors", None) or (resp.get("vectors", {}) if isinstance(resp, dict) else {})
        for vec in vectors.values():
            meta = getattr(vec, "metadata", None) or (vec.get("metadata", {}) if isinstance(vec, dict) else {})
            source = str(meta.get("source") or "Unknown source")
            if source.startswith("http://") or source.startswith("https://"):
                name = source
            else:
                name = Path(source).name or source
            counts[name] += 1

    return [{"filename": name, "chunks": count} for name, count in sorted(counts.items())]