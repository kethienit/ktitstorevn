import { ArrowLeftRight, FileText } from 'lucide-react';
import { useState } from 'react';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { CurrencyConverterPanel } from './components/CurrencyConverterPanel';
import { NumberToWordsPanel } from './components/NumberToWordsPanel';

type Tab = 'words' | 'fx';

export default function MoneyToolsPage() {
  const [tab, setTab] = useState<Tab>('words');
  const [vndDigits, setVndDigits] = useState('1500000');

  // State tab chuyển đổi ngoại tệ
  const [fxAmount, setFxAmount] = useState('100');
  const [fromCode, setFromCode] = useState('USD');
  const [toCode, setToCode] = useState('VND');

  const handleSendToConverter = (digits: string) => {
    setFxAmount(digits);
    setFromCode('VND');
    setToCode('USD');
    setTab('fx');
  };

  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-xl">
        <SegmentedControl<Tab>
          ariaLabel="Chọn chế độ công cụ tiền tệ"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'words', label: 'Đọc số tiền thành chữ', icon: <FileText className="h-4 w-4 shrink-0" /> },
            { value: 'fx', label: 'Chuyển đổi ngoại tệ', icon: <ArrowLeftRight className="h-4 w-4 shrink-0" /> },
          ]}
        />
      </div>

      {tab === 'words' ? (
        <NumberToWordsPanel
          digits={vndDigits}
          onChangeDigits={setVndDigits}
          onSendToConverter={handleSendToConverter}
        />
      ) : (
        <CurrencyConverterPanel
          amountText={fxAmount}
          fromCode={fromCode}
          toCode={toCode}
          onChangeAmount={setFxAmount}
          onChangeFrom={setFromCode}
          onChangeTo={setToCode}
        />
      )}
    </div>
  );
}
