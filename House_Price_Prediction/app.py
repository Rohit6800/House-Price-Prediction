"""
app.py
------
Flask web server for HOUSE PRICE PREDICTION USING MACHINE LEARNING.
Loads the trained Scikit-learn Multiple Linear Regression model (model/house_model.pkl)
and serves interactive web pages and REST JSON endpoints.
"""

import csv
import io
import os
from datetime import datetime

import joblib
import pandas as pd
from flask import Flask, Response, jsonify, render_template, request, send_file

from train_model import (
    DATASET_PATH,
    MODEL_PATH,
    REQUIRED_COLUMNS,
    clean_housing_dataframe,
    train_and_save,
)

app = Flask(__name__)
PREDICTION_HISTORY: list[dict] = []


def get_model_artifact() -> dict:
    """Load the saved Joblib model, training it automatically on first startup if needed."""
    if not os.path.exists(MODEL_PATH):
        return train_and_save(DATASET_PATH, dataset_source="sample")
    return joblib.load(MODEL_PATH)


@app.route("/")
def index():
    artifact = get_model_artifact()
    df = pd.read_csv(DATASET_PATH)
    cleaned_df, _ = clean_housing_dataframe(df)
    return render_template(
        "index.html",
        artifact=artifact,
        records=cleaned_df.to_dict(orient="records"),
    )


@app.route("/prediction", methods=["GET", "POST"])
def prediction():
    artifact = get_model_artifact()
    result = None
    error = None
    entered = {}

    if request.method == "POST":
        try:
            area = float(request.form.get("area", ""))
            bedrooms = int(request.form.get("bedrooms", ""))
            bathrooms = float(request.form.get("bathrooms", ""))
            location = request.form.get("location", "").strip()
            age = float(request.form.get("age", ""))
            parking = request.form.get("parking", "Yes").strip()

            if not (250 <= area <= 20000):
                raise ValueError("Area must be between 250 and 20,000 sq ft.")
            if not (1 <= bedrooms <= 12):
                raise ValueError("Bedrooms must be between 1 and 12.")
            if not (1 <= bathrooms <= 10):
                raise ValueError("Bathrooms must be between 1 and 10.")
            if not (0 <= age <= 150):
                raise ValueError("House age must be between 0 and 150 years.")
            if parking not in ("Yes", "No"):
                raise ValueError("Parking must be Yes or No.")

            input_df = pd.DataFrame(
                [
                    {
                        "Area": area,
                        "Bedrooms": bedrooms,
                        "Bathrooms": bathrooms,
                        "Location": location,
                        "Age": age,
                        "Parking": parking,
                    }
                ]
            )
            predicted_price = float(artifact["pipeline"].predict(input_df)[0])
            predicted_price = max(25000.0, predicted_price)

            entered = {
                "Area": area,
                "Bedrooms": bedrooms,
                "Bathrooms": bathrooms,
                "Location": location,
                "Age": age,
                "Parking": parking,
            }
            result = round(predicted_price, 2)

            PREDICTION_HISTORY.insert(
                0,
                {
                    "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                    **entered,
                    "Predicted_Price": result,
                },
            )
        except ValueError as exc:
            error = str(exc)

    return render_template(
        "prediction.html",
        artifact=artifact,
        result=result,
        entered=entered,
        error=error,
        history=PREDICTION_HISTORY,
    )


@app.route("/api/predict", methods=["POST"])
def api_predict():
    """JSON prediction endpoint backed by the trained Joblib Linear Regression pipeline."""
    artifact = get_model_artifact()
    payload = request.get_json(silent=True) or {}
    try:
        input_df = pd.DataFrame(
            [
                {
                    "Area": float(payload["area"]),
                    "Bedrooms": int(payload["bedrooms"]),
                    "Bathrooms": float(payload["bathrooms"]),
                    "Location": str(payload["location"]).strip(),
                    "Age": float(payload["age"]),
                    "Parking": str(payload["parking"]).strip(),
                }
            ]
        )
        price = max(25000.0, float(artifact["pipeline"].predict(input_df)[0]))
        return jsonify(
            {
                "predicted_price": round(price, 2),
                "r2_score": artifact["metrics"]["r2_score"],
                "rmse": artifact["metrics"]["rmse"],
            }
        )
    except (KeyError, ValueError, TypeError) as exc:
        return jsonify({"error": f"Invalid property input: {exc}"}), 400


@app.route("/dataset", methods=["GET", "POST"])
def dataset():
    upload_message = None
    upload_error = None

    if request.method == "POST" and "file" in request.files:
        uploaded = request.files["file"]
        if uploaded and uploaded.filename.lower().endswith(".csv"):
            try:
                uploaded_df = pd.read_csv(uploaded)
                missing_cols = [c for c in REQUIRED_COLUMNS if c not in uploaded_df.columns]
                if missing_cols:
                    upload_error = f"Missing columns: {', '.join(missing_cols)}"
                else:
                    uploaded_df.to_csv(DATASET_PATH, index=False)
                    train_and_save(DATASET_PATH, dataset_source="uploaded")
                    upload_message = f"Uploaded '{uploaded.filename}' and retrained model successfully."
            except Exception as exc:
                upload_error = f"Could not parse CSV: {exc}"
        else:
            upload_error = "Please upload a valid .csv file."

    artifact = get_model_artifact()
    raw_df = pd.read_csv(DATASET_PATH)
    summary = raw_df.describe().round(2).to_dict()
    return render_template(
        "dataset.html",
        artifact=artifact,
        rows=raw_df.head(50).to_dict(orient="records"),
        columns=raw_df.columns.tolist(),
        summary=summary,
        upload_message=upload_message,
        upload_error=upload_error,
    )


@app.route("/visualization")
def visualization():
    artifact = get_model_artifact()
    df = pd.read_csv(DATASET_PATH)
    cleaned_df, _ = clean_housing_dataframe(df)
    return render_template(
        "visualization.html",
        artifact=artifact,
        records=cleaned_df.to_dict(orient="records"),
    )


@app.route("/about")
def about():
    artifact = get_model_artifact()
    return render_template("about.html", artifact=artifact)


@app.route("/download-sample")
def download_sample():
    return send_file(DATASET_PATH, as_attachment=True, download_name="house_data.csv")


@app.route("/export-predictions")
def export_predictions():
    output = io.StringIO()
    fieldnames = [
        "timestamp",
        "Area",
        "Bedrooms",
        "Bathrooms",
        "Location",
        "Age",
        "Parking",
        "Predicted_Price",
    ]
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    for row in PREDICTION_HISTORY:
        writer.writerow(row)
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=prediction_history.csv"},
    )


if __name__ == "__main__":
    get_model_artifact()
    app.run(debug=True, port=5000)
