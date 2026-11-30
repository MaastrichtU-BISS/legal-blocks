"""What a person may publish: their datasets and trained models, as fair-publishing sees them.

Datasets deposit the table they were trained from. Models are exported by the
worker (legal-ml-core's model export: skops or safetensors, preprocessing.json
and a predict.py) and checked: the exported files must predict what the
platform's model predicts on texts from its own training data.
"""
import csv
import io
import os
import time

from fair_publishing import Artefact, DepositFile, RoundTrip
from legal_ml_core import db
from legal_ml_core.model_export import ExportError, request_model_export
from legal_ml_core.models import Dataset, Model

CHECK_TEXTS = 20
# fair-publishing asks for the round trip and then for the files, one request
# apart; the same export answers both.
EXPORT_REUSE_SECONDS = 600


def source_of(dataset):
    """Where the platform said the data came from, without its fingerprint."""
    description = (dataset.description or "").strip()
    if description.startswith("From "):
        return description.split(" · ")[0][len("From ") :]
    return None


def label_sources(dataset):
    """Where the labels came from, as fair-publishing's provenance counts them."""
    source = source_of(dataset)
    if source is None:
        where = "uploaded file"
    elif source.startswith("task"):
        where = f"annotation {source}"
    else:
        where = f"imported with {source}"
    return {where: dataset.row_count}


def check_texts(dataset, limit=CHECK_TEXTS):
    column = dataset.text_column or "text"
    texts = []
    with open(dataset.file_path, newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            text = (row.get(column) or "").strip()
            if text:
                texts.append(text)
            if len(texts) >= limit:
                break
    return texts


class PlatformArtefacts:
    """fair-publishing's ArtefactProvider over legal-ml-core's tables."""

    def __init__(self, redis_client, export=request_model_export, clock=time.monotonic):
        self._redis = redis_client
        self._export = export
        self._clock = clock
        self._exports = {}

    def list(self, owner_id):
        datasets = Dataset.query.filter_by(owner_id=str(owner_id)).order_by(Dataset.created_at.desc()).all()
        models = (
            Model.query.filter_by(owner_id=str(owner_id), status="completed").order_by(Model.created_at.desc()).all()
        )
        return [self._dataset(d) for d in datasets] + [self._model(m) for m in models]

    def get(self, owner_id, kind, artefact_id):
        if kind == "dataset":
            found = Dataset.query.filter_by(id=str(artefact_id), owner_id=str(owner_id)).first()
            return self._dataset(found) if found else None
        if kind == "model":
            found = Model.query.filter_by(id=str(artefact_id), owner_id=str(owner_id), status="completed").first()
            return self._model(found) if found else None
        return None

    def files(self, owner_id, artefact):
        if artefact.kind == "dataset":
            dataset = Dataset.query.filter_by(id=artefact.id, owner_id=str(owner_id)).first()
            with open(dataset.file_path, "rb") as handle:
                return [DepositFile("data.csv", handle.read())]
        exported = self._exported(owner_id, artefact.id)
        files = []
        for name in exported["files"]:
            with open(os.path.join(exported["directory"], name), "rb") as handle:
                files.append(DepositFile(name, handle.read()))
        return files

    def verify(self, owner_id, artefact):
        if artefact.kind == "dataset":
            return RoundTrip(ok=True)
        try:
            check = self._exported(owner_id, artefact.id)["round_trip"]
        except (ExportError, OSError, ValueError) as error:
            return RoundTrip(ok=False, detail=str(error))
        return RoundTrip(ok=bool(check.get("ok")), detail=check.get("detail", ""))

    def _exported(self, owner_id, model_id):
        now = self._clock()
        cached = self._exports.get(model_id)
        if cached and now - cached[0] < EXPORT_REUSE_SECONDS:
            return cached[1]
        model = Model.query.filter_by(id=model_id, owner_id=str(owner_id)).first()
        dataset = db.session.get(Dataset, model.dataset_id)
        result = self._export(self._redis, model, check_texts(dataset))
        self._exports[model_id] = (now, result)
        return result

    @staticmethod
    def _dataset(dataset):
        return Artefact(
            kind="dataset",
            id=str(dataset.id),
            title=dataset.name,
            description=f"{dataset.row_count} rows of legal text for {dataset.task_type.replace('_', ' ')}.",
            task_type=dataset.task_type,
            provenance={"platform": "Legal Blocks", "sources": label_sources(dataset)},
        )

    @staticmethod
    def _model(model):
        dataset = db.session.get(Dataset, model.dataset_id)
        metrics = model.metrics or {}
        return Artefact(
            kind="model",
            id=str(model.id),
            title=model.name,
            description=f"A {model.model_type.replace('_', ' ')} model trained on {dataset.name}.",
            task_type=dataset.task_type,
            training_dataset={"id": str(dataset.id), "title": dataset.name},
            provenance={
                "platform": "Legal Blocks",
                "sources": label_sources(dataset),
                "model_type": model.model_type,
                **({"accuracy": metrics["accuracy"]} if isinstance(metrics.get("accuracy"), (int, float)) else {}),
            },
        )
