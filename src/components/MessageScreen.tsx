import React from 'react';

interface MessageScreenProps {
  title: string;
  text: string;
  buttonText: string;
  onAction: () => void;
}

export const MessageScreen: React.FC<MessageScreenProps> = ({
  title,
  text,
  buttonText,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-4 sm:p-8 text-center min-h-[50vh] max-w-2xl mx-auto">
      <h2
        className="text-2xl sm:text-3xl md:text-4xl font-bold mb-6 text-cyan-300 font-tech uppercase tracking-wider"
        dangerouslySetInnerHTML={{ __html: title }}
      />
      <p
        className="text-gray-300 mb-8 text-sm sm:text-base font-tech leading-relaxed"
        dangerouslySetInnerHTML={{ __html: text }}
      />
      <button
        onClick={onAction}
        className="action-btn py-3 px-8 text-lg font-bold"
      >
        {buttonText}
      </button>
    </div>
  );
};
