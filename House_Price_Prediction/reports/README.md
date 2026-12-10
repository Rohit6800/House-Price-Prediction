# Model Evaluation Reports

Run `python train_model.py` from inside `House_Price_Prediction/` to generate:
- `reports/model_metrics.json` — R² Score, MSE, RMSE, MAE, and before/after cleaning statistics.
- `model/house_model.pkl` — Serialized Scikit-learn Multiple Linear Regression pipeline.
- `static/images/correlation_heatmap.png` & `static/images/actual_vs_predicted.png` — Static report plots.
