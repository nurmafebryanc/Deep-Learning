from flask import Flask, render_template, request, jsonify
import os
import random
import pandas as pd
import numpy as np

app = Flask(__name__, static_folder="static", template_folder="templates")

DATA_FILENAME = "Data Historis CUAN_Test2.csv"  # taruh file CSV ini di root project (nama persis)

def load_dataset():
    """
    Mencoba membaca CSV dataset yang diupload.
    File tampaknya dipisah dengan ';' dan header ada di baris pertama.
    Fungsi ini mengembalikan DataFrame dengan kolom: Date, Open, High, Low, Close, Adj Close, Volume
    Jika gagal, kembalikan None.
    """
    if not os.path.exists(DATA_FILENAME):
        return None
    try:
        # file uses semicolon as delimiter; some rows may have whitespace
        df = pd.read_csv(DATA_FILENAME, sep=';', engine='python')
        # jaga format kolom (hilangkan trailing/leading spasi)
        df.columns = [c.strip() for c in df.columns]
        # pastikan kolom Close ada; jika nilai string dengan persen, coba bersihkan
        # ubah koma ke titik jika ada
        for col in ['Open','High','Low','Close','Adj Close','Volume']:
            if col in df.columns:
                # remove % sign and commas, then convert
                df[col] = df[col].astype(str).str.replace('%','').str.replace(',','').str.strip()
                # replace empty with NaN
                df[col] = df[col].replace({'': np.nan, 'nan': np.nan})
                try:
                    df[col] = pd.to_numeric(df[col], errors='coerce')
                except Exception:
                    pass
        return df
    except Exception as e:
        print("Gagal load dataset:", e)
        return None

# Load dataset once on startup (if available)
DATA_DF = load_dataset()

# ------------------ ROUTING HALAMAN ------------------
@app.route('/')
def index():
    return render_template("index.html")

# (no separate routes needed — index contains panels)

# ------------------ API TUGAS 1: Kalkulator ------------------
@app.route('/api/calc', methods=['POST'])
def api_calc():
    data = request.json or {}
    op = data.get('op')
    try:
        a = int(data.get('a', 0))
        b = int(data.get('b', 0))
    except Exception:
        return jsonify({'ok': False, 'error': 'a dan b harus integer 0 atau 1'}), 400

    if op == 'and':
        res = a & b
    elif op == 'or':
        res = a | b
    elif op == 'xor':
        res = a ^ b
    elif op == 'nand':
        res = (~(a & b)) & 1
    elif op == 'nor':
        res = (~(a | b)) & 1
    elif op == 'xnor':
        res = (~(a ^ b)) & 1
    else:
        return jsonify({'ok': False, 'error': 'Operator tidak dikenali!'}), 400

    return jsonify({'ok': True, 'result': int(res)})

# ------------------ API TUGAS 2: Prediksi kata (mock) ------------------
@app.route('/api/predict_word', methods=['POST'])
def api_predict_word():
    data = request.json or {}
    text = (data.get('text') or "").strip()
    if not text:
        return jsonify({'ok': False, 'error': 'Teks tidak boleh kosong!'}), 400

    possible_words = [
        "masa depan", "teknologi", "AI", "belajar", "inovasi",
        "menarik", "hebat", "sukses", "cerdas", "kreatif",
        "membangun", "tantangan", "solusi", "data", "algoritma"
    ]
    generated = " ".join(random.choices(possible_words, k=random.randint(3,6)))
    result = f"{text} {generated}"
    return jsonify({'ok': True, 'input': text, 'prediction': result})

# ------------------ API TUGAS 3: Prediksi saham (pakai dataset jika ada) ------------------
@app.route('/api/predict_stock', methods=['POST'])
def api_predict_stock():
    data = request.json or {}
    symbol = (data.get('symbol') or 'DUMMY').upper()
    try:
        days = int(data.get('days', 7))
    except Exception:
        days = 7
    if days < 1: days = 1
    if days > 60: days = 60

    # Jika dataset tersedia, gunakan untuk membuat prediksi sederhana berbasis rata-rata perubahan harian
    if DATA_DF is not None and 'Close' in DATA_DF.columns:
        df = DATA_DF.copy().dropna(subset=['Close'])
        # gunakan kolom Close terakhir
        closes = df['Close'].values
        if len(closes) >= 2:
            # hitung daily returns (persentase)
            returns = np.diff(closes) / closes[:-1]
            mean_return = np.nanmean(returns)
            std_return = np.nanstd(returns)
            last_close = float(closes[-1])
            preds = []
            actuals = list(closes[-min(len(closes), days):])  # beberapa actual terakhir
            base = last_close
            for i in range(days):
                # simple forecast: gunakan mean_return dengan sedikit random berdasarkan std
                step_return = mean_return + random.uniform(-0.5, 0.5) * std_return
                base = base * (1 + step_return)
                preds.append(round(base, 2))
            # labels berdasarkan hari
            labels = [f"Hari ke-{i+1}" for i in range(days)]
            prediction_text = f"Harga prediksi terakhir: Rp {preds[-1]:,.2f}"
            return jsonify({
                "ok": True,
                "symbol": symbol,
                "model": data.get('model', 'MeanReturn'),
                "days": days,
                "prediction": prediction_text,
                "predictions": preds,
                "actual": [float(x) for x in actuals],
                "daysList": labels
            })
        # jika tidak cukup data, fallback ke dummy
    # fallback jika dataset tidak tersedia atau gagal
    base = float(data.get('base', 100.0))
    preds = [round(base + i * (random.uniform(0.5, 2.5)), 2) for i in range(days)]
    actual = [round(p + random.uniform(-3,3), 2) for p in preds]
    labels = [f"Hari ke-{i+1}" for i in range(days)]
    prediction_text = f"Harga prediksi terakhir: Rp {preds[-1]:,.2f}"
    return jsonify({
        "ok": True,
        "symbol": symbol,
        "model": data.get('model', 'Fallback'),
        "days": days,
        "prediction": prediction_text,
        "predictions": preds,
        "actual": actual,
        "daysList": labels
    })

if __name__ == '__main__':
    app.run(debug=True)
