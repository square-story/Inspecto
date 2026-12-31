import ContentSection from '@/components/content-section'
import MultiStepForm from './components/MultiStepForm'

export default function InspectionManagement() {

    return (
        <ContentSection
            title='Book an inspection'
            desc='Choose your vehicle and compare inspection coverage, duration and total price.'
            scrollAreaClassName=''
        >
            <MultiStepForm />
        </ContentSection>
    )
}
