"""Generate a balanced synthetic multilingual dataset for ReturnIQ development.
Output: data/processed/returniq_synthetic_15000.csv  (review_text, label, split)
Synthetic data only: use it to run the pipeline, not to claim real-world accuracy.
"""
import random
from pathlib import Path
import pandas as pd

random.seed(42)
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data" / "processed" / "returniq_synthetic_15000.csv"
OUT.parent.mkdir(parents=True, exist_ok=True)

items = ["shirt", "shoes", "jacket", "dress", "jeans", "kurta", "headphones", "phone case", "watch", "bag", "mixer grinder", "water bottle", "laptop sleeve", "t-shirt", "sneakers"]
wear = ["shirt", "shoes", "jacket", "dress", "jeans", "kurta", "t-shirt", "sneakers"]
colours = ["black", "blue", "red", "white", "green", "grey"]

T = {
"Sizing": [
 "The {w} is too tight and does not fit me.", "The {w} is much too small, I need a bigger size.",
 "The {w} is too loose and large for me.", "Size chart was wrong, the {w} does not fit properly.",
 "I ordered my usual size but the {w} is way too big.", "The {w} runs small, sleeves and waist are too tight.",
 "Fit is terrible, the {w} is baggy around the chest.", "Too short in length, the {w} does not fit my height.",
 "Please let me exchange for a larger size, the {w} is tight.", "The {w} is a size smaller than the label says.",
 "Mera {w} bahut tight hai, size fit nahi hua.", "Yeh {w} bahut bada hai, mujhe chhota size chahiye.",
 "Size galat hai, {w} fitting mein nahi aaya.", "{w} ka size chhota nikla, return karna hai.",
 "मेरी शर्ट बहुत तंग है, साइज़ ठीक नहीं है।", "यह जूते बहुत बड़े हैं, फिट नहीं हो रहे।",
 "నా షర్ట్ చాలా బిగుతుగా ఉంది, సైజ్ సరిపోలేదు.", "Naa {w} size chala pedda undi, fit avvaledu."],
"Damaged Item": [
 "The {i} arrived cracked and the box was damaged.", "Received a broken {i}, it was damaged in transit.",
 "The {i} is defective and stopped working after one day.", "There is a tear and a big scratch on the {i}.",
 "The {i} came with a dent and loose parts, clearly damaged.", "Packaging was crushed and the {i} is broken.",
 "The screen of the {i} is cracked, very poor packing.", "Stitching came apart on the {i}, it looks defective.",
 "The {i} was leaking and the seal was broken on arrival.", "Item is faulty, the {i} does not turn on at all.",
 "Mera {i} toota hua aaya, packing kharab thi.", "{i} damaged mila, bilkul kharab product hai.",
 "Product defective hai, {i} kaam nahi kar raha.", "डिब्बा टूटा हुआ था और सामान खराब निकला।",
 "प्रोडक्ट टूटा हुआ आया, बिल्कुल खराब है।", "నాకు వచ్చిన వస్తువు విరిగిపోయి ఉంది, పాడైపోయింది.", "Naaku {i} damage ayyi vacchindi, broken undi."],
"Wrong Product": [
 "I ordered a {c} {w} but received a {c2} one.", "Wrong item delivered, I asked for a {i} and got a different product.",
 "They sent me the wrong {i}, not what I ordered.", "The {i} in the box is a different model than the one on the order.",
 "Received someone else's order, this is not my {i}.", "I ordered {c} {w} but got the wrong colour and design.",
 "Completely different product arrived instead of the {i}.", "The package had the wrong size variant and wrong item, not my {i}.",
 "Order mismatch, I got a {i} instead of a {w}.", "Seller shipped an incorrect item, this is not the {i} I bought.",
 "Maine {c} {w} order kiya tha lekin galat product aaya.", "Galat item mila, mera {i} nahi hai yeh.",
 "Order kuch aur tha, kuch aur bhej diya.", "मैंने काली शर्ट मंगाई थी लेकिन सफेद आई, गलत सामान मिला।",
 "गलत प्रोडक्ट डिलीवर हुआ, यह मेरा ऑर्डर नहीं है।", "నేను నల్ల షూస్ ఆర్డర్ చేశాను కానీ తెల్ల సాండల్స్ వచ్చాయి.", "Naaku wrong item vacchindi, nenu order chesindi kaadu."],
"Late Delivery": [
 "The package arrived {n} days after the promised date.", "Delivery was very late, I waited {n} days extra.",
 "My order is still not delivered, it is {n} days overdue.", "It was supposed to arrive last week but came {n} days late.",
 "Shipping took far too long, the {i} reached after the festival.", "Courier delayed the parcel by {n} days with no update.",
 "Delivered way past the expected date, no longer needed the {i}.", "Tracking has not moved for {n} days, the delivery is delayed.",
 "The {i} came too late for the event, delivery was slow.", "Promised two day delivery but it took {n} days.",
 "Mera order abhi tak nahi aaya, delivery bahut late hui.", "{n} din der se aaya parcel, delivery late thi.",
 "Delivery mein bahut der ho gayi, samay par nahi mila.", "ऑर्डर बहुत देर से पहुंचा, डिलीवरी लेट हो गई।",
 "पार्सल अभी तक नहीं आया, बहुत देरी हुई।", "డెలివరీ చాలా ఆలస్యంగా వచ్చింది, చెప్పిన తేదీకి రాలేదు.", "Naa order inka raledu, chala late ayyindi."],
}
extras = ["", "", "", " Please help.", " Very disappointed.", " Want to return it.", " Please refund.", " Not happy.", " Thanks."]

def typo(s):
    if random.random() < 0.12 and len(s) > 15:
        i = random.randrange(3, len(s) - 3)
        s = s[:i] + s[i + 1:]
    return s

rows = []
for label, temps in T.items():
    seen = set()
    while len(seen) < 500:
        t = random.choice(temps)
        c, c2 = random.sample(colours, 2)
        txt = t.format(w=random.choice(wear), i=random.choice(items), c=c, c2=c2, n=random.randint(2, 12))
        txt = typo(txt + random.choice(extras))
        if random.random() < 0.15: txt = txt.lower()
        seen.add(txt)
    rows += [(t, label) for t in seen]

df = pd.DataFrame(rows, columns=["review_text", "label"]).sample(frac=1, random_state=42).reset_index(drop=True)
df["split"] = "train"
for lab, idx in df.groupby("label").groups.items():
    df.loc[list(idx)[: int(len(idx) * 0.2)], "split"] = "test"
df.to_csv(OUT, index=False, encoding="utf-8")
print(f"Wrote {len(df)} rows to {OUT}")
print(df.groupby(["split", "label"]).size())
