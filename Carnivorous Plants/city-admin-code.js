const adminDateFormat = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles', month: 'numeric', day: 'numeric', year: '2-digit'
});

const CityAdminCode = {
    dateCode(date = new Date()) {
        const parts = adminDateFormat.formatToParts(date);
        const value = type => parts.find(part => part.type === type).value;
        return String(Number(value('month'))) + String(Number(value('day'))) + value('year');
    },

    accepts(code) {
        return typeof code === 'string' && (code === '3533' || code === CityAdminCode.dateCode());
    }
};

if (typeof module === 'object' && module.exports) module.exports = CityAdminCode;
